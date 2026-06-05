const express = require('express');
const { v4: uuidv4 } = require('uuid');
const {
  createCheckin, getCheckinById, getCheckinByBookingId,
  updateCheckin, getAllCheckins, getOccupiedSeatsForFlight
} = require('../db/checkins.db');
const { verifyToken, requireRole } = require('../middleware/auth');
const { publishEvent } = require('../../../../shared/events/publisher');
const { EVENTS } = require('../../../../shared/events/eventTypes');

const router = express.Router();

// Generate a full seat map for a flight, marking seats occupied from DB
async function buildSeatMap(flightId) {
  const occupied = await getOccupiedSeatsForFlight(flightId);
  const seats = [];
  const columns = ['A', 'B', 'C', 'D', 'E', 'F'];
  for (let row = 1; row <= 50; row++) {
    for (const col of columns) {
      const seatNumber = `${row}${col}`;
      let cabinClass;
      if (row <= 10) cabinClass = 'first';
      else if (row <= 20) cabinClass = 'business';
      else cabinClass = 'economy';

      seats.push({ seatNumber, row, column: col, cabinClass, isOccupied: occupied.has(seatNumber) });
    }
  }
  return seats;
}

/**
 * @swagger
 * /checkin:
 *   post:
 *     summary: Perform online check-in for a booking
 *     tags: [Check-in]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [bookingId, flightId, passengers]
 *             properties:
 *               bookingId:
 *                 type: string
 *               flightId:
 *                 type: string
 *               passengers:
 *                 type: array
 *     responses:
 *       201:
 *         description: Check-in successful, boarding passes issued
 *       400:
 *         description: Already checked in or seat unavailable
 */
router.post('/', verifyToken, async (req, res, next) => {
  try {
    const { bookingId, flightId, passengers } = req.body;

    if (!bookingId || !flightId || !passengers || passengers.length === 0) {
      return res.status(400).json({ error: 'bookingId, flightId and passengers are required' });
    }

    const existing = await getCheckinByBookingId(bookingId);
    if (existing && existing.status === 'checked_in') {
      return res.status(400).json({ error: 'Already checked in for this booking', checkinId: existing.id });
    }

    const seatMap = await buildSeatMap(flightId);

    const boardingPasses = passengers.map((passenger, index) => {
      let assignedSeat;

      if (passenger.seatNumber) {
        const requested = seatMap.find(s => s.seatNumber === passenger.seatNumber);
        if (!requested) {
          throw Object.assign(new Error(`Seat ${passenger.seatNumber} does not exist`), { status: 400 });
        }
        if (requested.isOccupied) {
          throw Object.assign(new Error(`Seat ${passenger.seatNumber} is already taken`), { status: 400 });
        }
        requested.isOccupied = true;
        assignedSeat = requested.seatNumber;
      } else {
        const available = seatMap.find(s => !s.isOccupied && s.cabinClass === 'economy');
        if (!available) {
          throw Object.assign(new Error('No available seats'), { status: 400 });
        }
        available.isOccupied = true;
        assignedSeat = available.seatNumber;
      }

      return {
        passengerName: passenger.name,
        passportNumber: passenger.passportNumber,
        seatNumber: assignedSeat,
        boardingGroup: index < 2 ? 'A' : 'B',
        boardingPassNumber: `BP-${uuidv4().slice(0, 8).toUpperCase()}`,
      };
    });

    const checkin = {
      id: `CI-${uuidv4().slice(0, 8).toUpperCase()}`,
      bookingId,
      flightId,
      userId: req.user.id,
      boardingPasses,
      status: 'checked_in',
      checkedInAt: new Date().toISOString(),
    };

    await createCheckin(checkin);

    publishEvent(EVENTS.CHECKIN_COMPLETED, 'checkin-service', {
      checkinId:      checkin.id,
      bookingId,
      flightId,
      userId:         checkin.userId,
      passengerCount: boardingPasses.length,
      seats:          boardingPasses.map(bp => bp.seatNumber),
      checkedInAt:    checkin.checkedInAt,
    }).catch(() => {});

    res.status(201).json({ message: 'Check-in successful', checkin });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /checkin/{bookingId}:
 *   get:
 *     summary: Get check-in status for a booking
 *     tags: [Check-in]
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
 *         description: Check-in details
 *       404:
 *         description: No check-in found for this booking
 */
router.get('/:bookingId', verifyToken, async (req, res, next) => {
  try {
    const checkin = await getCheckinByBookingId(req.params.bookingId);
    if (!checkin) {
      return res.status(404).json({ error: 'No check-in found for this booking' });
    }
    if (checkin.userId !== req.user.id && !['admin', 'staff'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Not authorised to view this check-in' });
    }
    res.json(checkin);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /checkin/seats/{flightId}:
 *   get:
 *     summary: Get seat map for a flight
 *     tags: [Check-in]
 *     parameters:
 *       - in: path
 *         name: flightId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Seat availability map
 */
router.get('/seats/:flightId', async (req, res, next) => {
  try {
    const seatMap = await buildSeatMap(req.params.flightId);
    res.json({
      flightId: req.params.flightId,
      totalSeats: seatMap.length,
      availableSeats: seatMap.filter(s => !s.isOccupied).length,
      occupiedSeats: seatMap.filter(s => s.isOccupied).length,
      byClass: {
        first:    { total: 60, available: seatMap.filter(s => s.cabinClass === 'first' && !s.isOccupied).length },
        business: { total: 60, available: seatMap.filter(s => s.cabinClass === 'business' && !s.isOccupied).length },
        economy:  { total: 180, available: seatMap.filter(s => s.cabinClass === 'economy' && !s.isOccupied).length },
      },
      seats: seatMap.map(s => ({ seatNumber: s.seatNumber, cabinClass: s.cabinClass, isOccupied: s.isOccupied })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /checkin/{id}/cancel:
 *   patch:
 *     summary: Cancel a check-in (staff/admin only)
 *     tags: [Check-in]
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
 *         description: Check-in cancelled
 */
router.patch('/:id/cancel', verifyToken, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const checkin = await getCheckinById(req.params.id);
    if (!checkin) return res.status(404).json({ error: 'Check-in not found' });

    const cancelled = { ...checkin, status: 'cancelled', cancelledAt: new Date().toISOString() };
    await updateCheckin(cancelled);

    res.json({ message: 'Check-in cancelled', checkin: cancelled });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /checkin/admin/all:
 *   get:
 *     summary: Get all check-ins (staff/admin only)
 *     tags: [Check-in]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All check-ins
 */
router.get('/admin/all', verifyToken, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const checkins = await getAllCheckins();
    res.json({ count: checkins.length, checkins });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
