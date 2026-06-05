const { flightOperations } = require('../data/operations');

async function getAllFlightOps({ status, origin, destination } = {}) {
  return flightOperations.filter(f => {
    if (status && f.status !== status) return false;
    if (origin && f.origin !== origin.toUpperCase()) return false;
    if (destination && f.destination !== destination.toUpperCase()) return false;
    return true;
  });
}

async function getFlightOpsById(id) {
  return flightOperations.find(f => f.id === id) || null;
}

async function updateFlightOps(item) {
  const idx = flightOperations.findIndex(f => f.id === item.id);
  if (idx >= 0) flightOperations[idx] = item;
  else flightOperations.push(item);
  return item;
}

module.exports = { getAllFlightOps, getFlightOpsById, updateFlightOps };
