const { checkins } = require('../data/checkins');

async function createCheckin(checkin) {
  checkins.push(checkin);
  return checkin;
}

async function getCheckinById(id) {
  return checkins.find(c => c.id === id) || null;
}

async function getCheckinByBookingId(bookingId) {
  return checkins.find(c => c.bookingId === bookingId) || null;
}

async function updateCheckin(checkin) {
  const index = checkins.findIndex(c => c.id === checkin.id);
  if (index >= 0) checkins[index] = checkin;
  return checkin;
}

async function getAllCheckins() {
  return [...checkins];
}

// Retrieve all occupied seat numbers for a flight across all checkins
async function getOccupiedSeatsForFlight(flightId) {
  const occupied = new Set();
  for (const item of checkins.filter(c => c.flightId === flightId && c.status === 'checked_in')) {
    for (const bp of (item.boardingPasses || [])) {
      occupied.add(bp.seatNumber);
    }
  }
  return occupied;
}

module.exports = { createCheckin, getCheckinById, getCheckinByBookingId, updateCheckin, getAllCheckins, getOccupiedSeatsForFlight };
