const express = require('express');
const { searchFlights, getFlightById } = require('../db/flights.db');

const router = express.Router();

/**
 * @swagger
 * /flights/search:
 *   get:
 *     summary: Search for available flights
 *     tags: [Flights]
 *     parameters:
 *       - in: query
 *         name: origin
 *         schema:
 *           type: string
 *       - in: query
 *         name: destination
 *         schema:
 *           type: string
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *       - in: query
 *         name: class
 *         schema:
 *           type: string
 *           enum: [economy, business, first]
 *     responses:
 *       200:
 *         description: List of matching flights
 */
router.get('/search', async (req, res, next) => {
  try {
    const { origin, destination, date, class: cabinClass } = req.query;
    const results = await searchFlights({ origin, destination, date });

    const formatted = results.map(f => ({
      id: f.id,
      flightNumber: f.flightNumber,
      origin: f.origin,
      originCity: f.originCity,
      destination: f.destination,
      destinationCity: f.destinationCity,
      departureTime: f.departureTime,
      arrivalTime: f.arrivalTime,
      duration: f.duration,
      aircraft: f.aircraft,
      availableSeats: f.availableSeats,
      price: cabinClass ? f.price[cabinClass] : f.price,
      status: f.status,
    }));

    res.json({ count: formatted.length, flights: formatted });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /flights/{id}:
 *   get:
 *     summary: Get flight details by ID
 *     tags: [Flights]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Flight details
 *       404:
 *         description: Flight not found
 */
router.get('/:id', async (req, res, next) => {
  try {
    const flight = await getFlightById(req.params.id);
    if (!flight) return res.status(404).json({ error: 'Flight not found' });
    res.json(flight);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
