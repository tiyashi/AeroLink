const { payments } = require('../data/payments');

async function createPayment(payment) {
  payments.push(payment);
  return payment;
}

async function getPaymentByTransaction(transactionId) {
  return payments.find(p => p.transactionId === transactionId) || null;
}

async function getPaymentByBooking(bookingId) {
  return payments.find(p => p.bookingId === bookingId) || null;
}

async function getAllPayments() {
  return [...payments];
}

async function updatePayment(payment) {
  const index = payments.findIndex(p => p.transactionId === payment.transactionId);
  if (index >= 0) payments[index] = payment;
  return payment;
}

module.exports = { createPayment, getPaymentByTransaction, getPaymentByBooking, getAllPayments, updatePayment };
