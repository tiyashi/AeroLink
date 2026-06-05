const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { createPayment, getPaymentByTransaction, getPaymentByBooking, getAllPayments, updatePayment } = require('../db/payments.db');
const { verifyToken, requireRole } = require('../middleware/auth');
const { publishEvent } = require('../../../../shared/events/publisher');
const { EVENTS } = require('../../../../shared/events/eventTypes');

const router = express.Router();

const GATEWAY_RESPONSES = {
  success:      { code: 'AUTH_SUCCESS',   message: 'Payment authorised' },
  card_declined:{ code: 'CARD_DECLINED',  message: 'Card declined by issuer' },
};

function maskCardNumber(cardNumber) {
  const clean = cardNumber.replace(/\D/g, '');
  return `****-****-****-${clean.slice(-4)}`;
}

function isValidCardNumber(cardNumber) {
  const clean = cardNumber.replace(/\D/g, '');
  if (clean.length < 13 || clean.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = clean.length - 1; i >= 0; i--) {
    let n = parseInt(clean[i], 10);
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

/**
 * @swagger
 * /payments/charge:
 *   post:
 *     summary: Process a payment for a booking
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Payment successful
 *       402:
 *         description: Payment declined
 */
router.post('/charge', verifyToken, async (req, res, next) => {
  try {
    const { bookingId, amount, currency = 'USD', paymentMethod } = req.body;

    if (!bookingId || !amount || !paymentMethod) {
      return res.status(400).json({ error: 'bookingId, amount and paymentMethod are required' });
    }

    if (amount <= 0) {
      return res.status(400).json({ error: 'Amount must be greater than 0' });
    }

    const existing = await getPaymentByBooking(bookingId);
    if (existing && existing.status === 'succeeded') {
      return res.status(400).json({ error: 'Payment already processed for this booking', transactionId: existing.transactionId });
    }

    if (paymentMethod.type === 'card') {
      if (!paymentMethod.cardNumber || !paymentMethod.cardHolderName || !paymentMethod.expiryMonth || !paymentMethod.expiryYear || !paymentMethod.cvv) {
        return res.status(400).json({ error: 'Card details incomplete' });
      }
      if (!isValidCardNumber(paymentMethod.cardNumber)) {
        return res.status(400).json({ error: 'Invalid card number' });
      }
      const expYear = parseInt(paymentMethod.expiryYear);
      const expMonth = parseInt(paymentMethod.expiryMonth);
      const now = new Date();
      if (expYear < now.getFullYear() || (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)) {
        return res.status(400).json({ error: 'Card has expired' });
      }
    }

    const gatewaySuccess = Math.random() > 0.1;
    const transactionId = `TXN-${uuidv4().slice(0, 12).toUpperCase()}`;
    const maskedCard = paymentMethod.type === 'card' ? maskCardNumber(paymentMethod.cardNumber) : null;

    const payment = {
      transactionId,
      bookingId,
      userId: req.user.id,
      amount,
      currency,
      paymentMethod: {
        type: paymentMethod.type,
        maskedCard,
        cardHolderName: paymentMethod.cardHolderName || null,
      },
      status: gatewaySuccess ? 'succeeded' : 'failed',
      gatewayResponse: gatewaySuccess ? GATEWAY_RESPONSES.success : GATEWAY_RESPONSES.card_declined,
      refunded: false,
      createdAt: new Date().toISOString(),
    };

    await createPayment(payment);

    if (!gatewaySuccess) {
      publishEvent(EVENTS.PAYMENT_FAILED, 'payment-service', {
        transactionId, bookingId, amount, currency, userId: req.user.id,
      }).catch(() => {});

      return res.status(402).json({
        error: 'Payment declined by issuer',
        transactionId,
        gatewayCode: payment.gatewayResponse.code,
      });
    }

    publishEvent(EVENTS.PAYMENT_SUCCEEDED, 'payment-service', {
      transactionId, bookingId, amount, currency,
      userId: req.user.id, maskedCard, processedAt: payment.createdAt,
    }).catch(() => {});

    res.status(201).json({
      message: 'Payment successful',
      transactionId,
      bookingId,
      amount,
      currency,
      status: 'succeeded',
      maskedCard,
      processedAt: payment.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /payments/{transactionId}:
 *   get:
 *     summary: Get payment details by transaction ID
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: transactionId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Payment details
 */
router.get('/:transactionId', verifyToken, async (req, res, next) => {
  try {
    const payment = await getPaymentByTransaction(req.params.transactionId);
    if (!payment) return res.status(404).json({ error: 'Transaction not found' });

    if (payment.userId !== req.user.id && !['admin', 'staff'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Not authorised to view this transaction' });
    }

    res.json(payment);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /payments/booking/{bookingId}:
 *   get:
 *     summary: Get payment for a booking
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: bookingId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Payment record
 */
router.get('/booking/:bookingId', verifyToken, async (req, res, next) => {
  try {
    const payment = await getPaymentByBooking(req.params.bookingId);
    if (!payment) return res.status(404).json({ error: 'No payment found for this booking' });

    if (payment.userId !== req.user.id && !['admin', 'staff'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Not authorised' });
    }

    res.json(payment);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /payments/{transactionId}/refund:
 *   post:
 *     summary: Issue a refund for a payment
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: transactionId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Refund issued
 */
router.post('/:transactionId/refund', verifyToken, async (req, res, next) => {
  try {
    const payment = await getPaymentByTransaction(req.params.transactionId);
    if (!payment) return res.status(404).json({ error: 'Transaction not found' });

    if (payment.status !== 'succeeded') {
      return res.status(400).json({ error: 'Can only refund successful payments' });
    }
    if (payment.refunded) {
      return res.status(400).json({ error: 'Payment has already been refunded' });
    }
    if (payment.userId !== req.user.id && !['admin', 'staff'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Not authorised to refund this payment' });
    }

    const { amount: refundAmount, reason = 'Booking cancellation' } = req.body;
    const finalAmount = refundAmount || payment.amount;

    if (finalAmount > payment.amount) {
      return res.status(400).json({ error: 'Refund amount cannot exceed original payment amount' });
    }

    const refundId = `RFD-${uuidv4().slice(0, 10).toUpperCase()}`;
    const updated = {
      ...payment,
      refunded: true,
      refundId,
      refundReason: reason,
      refundAmount: finalAmount,
      refundedAt: new Date().toISOString(),
      status: finalAmount === payment.amount ? 'refunded' : 'partially_refunded',
    };
    await updatePayment(updated);

    res.json({
      message: 'Refund issued successfully',
      refundId,
      amount: finalAmount,
      currency: payment.currency,
      status: 'succeeded',
      processedAt: updated.refundedAt,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /payments/admin/all:
 *   get:
 *     summary: Get all transactions (admin only)
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All payment transactions
 */
router.get('/admin/all', verifyToken, requireRole('admin'), async (req, res, next) => {
  try {
    const payments = await getAllPayments();
    const total = payments.reduce((sum, p) => p.status === 'succeeded' ? sum + p.amount : sum, 0);
    res.json({ count: payments.length, totalRevenue: total, currency: 'USD', payments });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
