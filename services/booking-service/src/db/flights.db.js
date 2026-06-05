const { flights } = require('../data/flights');

async function getFlightById(id) {
  return flights.find(f => f.id === id) || null;
}

async function searchFlights({ origin, destination, date } = {}) {
  return flights.filter(f => {
    if (f.availableSeats <= 0) return false;
    if (origin && f.origin !== origin.toUpperCase()) return false;
    if (destination && f.destination !== destination.toUpperCase()) return false;
    if (date && !f.departureTime.startsWith(date)) return false;
    return true;
  });
}

async function updateFlightSeats(id, availableSeats, status) {
  const flight = flights.find(f => f.id === id);
  if (!flight) return null;
  flight.availableSeats = availableSeats;
  flight.status = status;
  return flight;
}

module.exports = { getFlightById, searchFlights, updateFlightSeats };
