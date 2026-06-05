const { baggageItems } = require('../data/baggage');

async function createBaggage(item) {
  baggageItems.push(item);
  return item;
}

async function getBaggageById(id) {
  return baggageItems.find(b => b.id === id) || null;
}

async function getBaggageByTag(tagNumber) {
  return baggageItems.find(b => b.tagNumber === tagNumber) || null;
}

async function getBaggageByBooking(bookingId) {
  return baggageItems.filter(b => b.bookingId === bookingId);
}

async function updateBaggage(item) {
  const idx = baggageItems.findIndex(b => b.id === item.id);
  if (idx >= 0) baggageItems[idx] = item;
  return item;
}

module.exports = { createBaggage, getBaggageById, getBaggageByTag, getBaggageByBooking, updateBaggage };
