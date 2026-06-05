const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { createBaggage, getBaggageById, getBaggageByTag, getBaggageByBooking, updateBaggage } = require('../db/baggage.db');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();

const STATUS_FLOW = [
  'registered', 'check_in_drop', 'security_screening', 'loaded',
  'in_transit', 'arrived', 'collected',
];

const STATUS_DESCRIPTIONS = {
  registered: 'Baggage registered at check-in counter',
  check_in_drop: 'Baggage dropped at check-in belt',
  security_screening: 'Baggage undergoing security screening',
  loaded: 'Baggage loaded onto aircraft',
  in_transit: 'Flight is in transit — baggage on board',
  arrived: 'Flight arrived — baggage on baggage carousel',
  collected: 'Baggage collected by passenger',
  lost: 'Baggage could not be located — investigation underway',
  damaged: 'Baggage arrived with damage — report filed',
};

/**
 * @swagger
 * /baggage/register:
 *   post:
 *     summary: Register baggage for a flight booking
 *     tags: [Baggage]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [bookingId, flightId, items]
 *             properties:
 *               bookingId:
 *                 type: string
 *               flightId:
 *                 type: string
 *               items:
 *                 type: array
 *     responses:
 *       201:
 *         description: Baggage registered with tracking tags
 */
router.post('/register', verifyToken, async (req, res, next) => {
  try {
    const { bookingId, flightId, items } = req.body;

    if (!bookingId || !flightId || !items || items.length === 0) {
      return res.status(400).json({ error: 'bookingId, flightId and items are required' });
    }

    const registered = [];
    for (const item of items) {
      const tagNumber = `AE-${uuidv4().slice(0, 10).toUpperCase()}`;
      const baggage = {
        id: `BAG-${uuidv4().slice(0, 8).toUpperCase()}`,
        tagNumber,
        bookingId,
        flightId,
        userId: req.user.id,
        description: item.description || 'Suitcase',
        weightKg: item.weightKg || 0,
        type: item.type || 'checked',
        status: 'registered',
        statusDescription: STATUS_DESCRIPTIONS['registered'],
        statusHistory: [{
          status: 'registered',
          description: STATUS_DESCRIPTIONS['registered'],
          timestamp: new Date().toISOString(),
          updatedBy: 'system',
        }],
        registeredAt: new Date().toISOString(),
      };
      await createBaggage(baggage);
      registered.push({ id: baggage.id, tagNumber, description: baggage.description, weightKg: baggage.weightKg, type: baggage.type, status: baggage.status });
    }

    res.status(201).json({ message: 'Baggage registered successfully', bookingId, flightId, baggageCount: registered.length, items: registered });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /baggage/track/{tagNumber}:
 *   get:
 *     summary: Track baggage by tag number
 *     tags: [Baggage]
 *     parameters:
 *       - in: path
 *         name: tagNumber
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Baggage tracking details
 *       404:
 *         description: Baggage tag not found
 */
router.get('/track/:tagNumber', async (req, res, next) => {
  try {
    const bag = await getBaggageByTag(req.params.tagNumber);
    if (!bag) return res.status(404).json({ error: 'Baggage tag not found' });

    res.json({
      tagNumber: bag.tagNumber,
      description: bag.description,
      weightKg: bag.weightKg,
      type: bag.type,
      flightId: bag.flightId,
      currentStatus: bag.status,
      statusDescription: bag.statusDescription,
      statusHistory: bag.statusHistory,
      registeredAt: bag.registeredAt,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /baggage/booking/{bookingId}:
 *   get:
 *     summary: Get all baggage for a booking
 *     tags: [Baggage]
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
 *         description: All baggage items for the booking
 */
router.get('/booking/:bookingId', verifyToken, async (req, res, next) => {
  try {
    const items = await getBaggageByBooking(req.params.bookingId);
    if (items.length === 0) return res.status(404).json({ error: 'No baggage found for this booking' });

    if (items[0].userId !== req.user.id && !['staff', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Not authorised to view this baggage' });
    }

    res.json({ bookingId: req.params.bookingId, count: items.length, items });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /baggage/{id}/status:
 *   patch:
 *     summary: Update baggage status (staff/admin only)
 *     tags: [Baggage]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Status updated
 */
router.patch('/:id/status', verifyToken, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const { status, notes } = req.body;
    const bag = await getBaggageById(req.params.id);
    if (!bag) return res.status(404).json({ error: 'Baggage not found' });

    const validStatuses = [...STATUS_FLOW, 'lost', 'damaged'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
    }

    const updated = {
      ...bag,
      status,
      statusDescription: STATUS_DESCRIPTIONS[status],
      statusHistory: [...(bag.statusHistory || []), {
        status,
        description: STATUS_DESCRIPTIONS[status],
        notes: notes || null,
        timestamp: new Date().toISOString(),
        updatedBy: req.user.email,
      }],
    };
    await updateBaggage(updated);

    res.json({ message: 'Baggage status updated', tagNumber: updated.tagNumber, currentStatus: updated.status, statusDescription: updated.statusDescription });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /baggage/report/lost:
 *   post:
 *     summary: Report lost baggage
 *     tags: [Baggage]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [tagNumber, contactEmail]
 *     responses:
 *       200:
 *         description: Lost baggage report filed
 */
router.post('/report/lost', verifyToken, async (req, res, next) => {
  try {
    const { tagNumber, contactEmail, description } = req.body;
    const bag = await getBaggageByTag(tagNumber);
    if (!bag) return res.status(404).json({ error: 'Baggage tag not found' });

    const updated = {
      ...bag,
      status: 'lost',
      statusDescription: STATUS_DESCRIPTIONS['lost'],
      statusHistory: [...(bag.statusHistory || []), {
        status: 'lost',
        description: 'Passenger reported baggage as lost',
        notes: description || null,
        contactEmail,
        timestamp: new Date().toISOString(),
        updatedBy: req.user.email,
      }],
    };
    await updateBaggage(updated);

    const reportId = `RPT-${uuidv4().slice(0, 8).toUpperCase()}`;
    res.json({ message: 'Lost baggage report filed. Our team will contact you within 24 hours.', reportId, tagNumber, contactEmail });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
