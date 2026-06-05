const { bookings } = require('../data/flights');

async function createBooking(booking) {
  bookings.push(booking);
  return booking;
}

async function getBookingById(id) {
  return bookings.find(b => b.id === id) || null;
}

async function getBookingsByUser(userId) {
  return bookings.filter(b => b.userId === userId);
}

async function getAllBookings() {
  return [...bookings];
}

async function updateBooking(booking) {
  const idx = bookings.findIndex(b => b.id === booking.id);
  if (idx >= 0) bookings[idx] = booking;
  return booking;
}

module.exports = { createBooking, getBookingById, getBookingsByUser, getAllBookings, updateBooking };
