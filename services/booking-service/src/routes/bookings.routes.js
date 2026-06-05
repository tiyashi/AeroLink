const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getFlightById, updateFlightSeats } = require('../db/flights.db');
const { createBooking, getBookingById, getBookingsByUser, getAllBookings, updateBooking } = require('../db/bookings.db');
const { verifyToken, requireRole } = require('../middleware/auth');
const { publishEvent } = require('../../../../shared/events/publisher');
const { EVENTS } = require('../../../../shared/events/eventTypes');

const router = express.Router();

/**
 * @swagger
 * /bookings:
 *   post:
 *     summary: Create a new flight booking
 *     tags: [Bookings]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [flightId, passengers, cabinClass]
 *             properties:
 *               flightId:
 *                 type: string
 *               cabinClass:
 *                 type: string
 *                 enum: [economy, business, first]
 *               passengers:
 *                 type: array
 *                 items:
 *                   type: object
 *     responses:
 *       201:
 *         description: Booking created successfully
 *       400:
 *         description: Validation error or no seats available
 *       404:
 *         description: Flight not found
 */
router.post('/', verifyToken, async (req, res, next) => {
  try {
    const { flightId, passengers, cabinClass = 'economy' } = req.body;

    if (!flightId || !passengers || !Array.isArray(passengers) || passengers.length === 0) {
      return res.status(400).json({ error: 'flightId and at least one passenger are required' });
    }

    const flight = await getFlightById(flightId);
    if (!flight) return res.status(404).json({ error: 'Flight not found' });

    if (flight.availableSeats < passengers.length) {
      return res.status(400).json({
        error: 'Not enough seats available',
        available: flight.availableSeats,
        requested: passengers.length,
      });
    }

    if (!flight.price[cabinClass]) {
      return res.status(400).json({ error: `Invalid cabin class: ${cabinClass}` });
    }

    const newAvailable = flight.availableSeats - passengers.length;
    const newStatus = newAvailable === 0 ? 'fully_booked' : flight.status;
    await updateFlightSeats(flightId, newAvailable, newStatus);

    const booking = {
      id: `BK-${uuidv4().slice(0, 8).toUpperCase()}`,
      userId: req.user.id,
      userEmail: req.user.email,
      flightId,
      flightNumber: flight.flightNumber,
      origin: flight.origin,
      destination: flight.destination,
      departureTime: flight.departureTime,
      arrivalTime: flight.arrivalTime,
      cabinClass,
      passengers,
      totalAmount: flight.price[cabinClass] * passengers.length,
      currency: 'USD',
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };

    await createBooking(booking);

    publishEvent(EVENTS.BOOKING_CREATED, 'booking-service', {
      bookingId:     booking.id,
      userId:        booking.userId,
      userEmail:     booking.userEmail,
      flightId:      booking.flightId,
      flightNumber:  booking.flightNumber,
      origin:        booking.origin,
      destination:   booking.destination,
      departureTime: booking.departureTime,
      cabinClass:    booking.cabinClass,
      passengers:    booking.passengers,
      totalAmount:   booking.totalAmount,
      currency:      booking.currency,
    }).catch(() => {});

    res.status(201).json({ message: 'Booking confirmed', booking });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /bookings:
 *   get:
 *     summary: Get all bookings for the authenticated user
 *     tags: [Bookings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of user bookings
 */
router.get('/', verifyToken, async (req, res, next) => {
  try {
    const bookings = req.user.role === 'admin'
      ? await getAllBookings()
      : await getBookingsByUser(req.user.id);

    res.json({ count: bookings.length, bookings });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /bookings/{id}:
 *   get:
 *     summary: Get a specific booking by ID
 *     tags: [Bookings]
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
 *         description: Booking details
 *       403:
 *         description: Not authorised
 *       404:
 *         description: Booking not found
 */
router.get('/:id', verifyToken, async (req, res, next) => {
  try {
    const booking = await getBookingById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });

    if (booking.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorised to view this booking' });
    }

    res.json(booking);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /bookings/{id}/cancel:
 *   patch:
 *     summary: Cancel a booking
 *     tags: [Bookings]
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
 *         description: Booking cancelled
 *       400:
 *         description: Booking already cancelled
 *       403:
 *         description: Not authorised
 *       404:
 *         description: Booking not found
 */
router.patch('/:id/cancel', verifyToken, async (req, res, next) => {
  try {
    const booking = await getBookingById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });

    if (booking.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorised to cancel this booking' });
    }

    if (booking.status === 'cancelled') {
      return res.status(400).json({ error: 'Booking is already cancelled' });
    }

    // Restore seats
    const flight = await getFlightById(booking.flightId);
    if (flight) {
      const restored = flight.availableSeats + booking.passengers.length;
      const newStatus = flight.status === 'fully_booked' ? 'scheduled' : flight.status;
      await updateFlightSeats(booking.flightId, restored, newStatus);
    }

    const cancelled = {
      ...booking,
      status: 'cancelled',
      cancelledAt: new Date().toISOString(),
    };
    await updateBooking(cancelled);

    publishEvent(EVENTS.BOOKING_CANCELLED, 'booking-service', {
      bookingId:    cancelled.id,
      userId:       cancelled.userId,
      flightId:     cancelled.flightId,
      flightNumber: cancelled.flightNumber,
      cancelledAt:  cancelled.cancelledAt,
    }).catch(() => {});

    res.json({ message: 'Booking cancelled successfully', booking: cancelled });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /bookings/admin/all:
 *   get:
 *     summary: Get all bookings (admin only)
 *     tags: [Bookings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All bookings in the system
 */
router.get('/admin/all', verifyToken, requireRole('admin'), async (req, res, next) => {
  try {
    const bookings = await getAllBookings();
    res.json({ count: bookings.length, bookings });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
