const express = require('express');
const { getAllFlightOps, getFlightOpsById, updateFlightOps } = require('../db/flight-ops.db');
const { verifyToken, requireRole } = require('../middleware/auth');
const { publishEvent } = require('../../../../shared/events/publisher');
const { EVENTS } = require('../../../../shared/events/eventTypes');

const router = express.Router();

const VALID_STATUSES = ['scheduled', 'boarding', 'departed', 'in_flight', 'landed', 'arrived', 'delayed', 'cancelled', 'diverted'];

/**
 * @swagger
 * /operations/flights:
 *   get:
 *     summary: Get all flight operations status
 *     tags: [Flight Operations]
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *       - in: query
 *         name: origin
 *         schema:
 *           type: string
 *       - in: query
 *         name: destination
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of flight operations
 */
router.get('/flights', async (req, res, next) => {
  try {
    const { status, origin, destination } = req.query;
    const results = await getAllFlightOps({ status, origin, destination });
    res.json({ count: results.length, flights: results });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /operations/flights/{id}:
 *   get:
 *     summary: Get live status for a specific flight
 *     tags: [Flight Operations]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Flight operational details
 *       404:
 *         description: Flight not found
 */
router.get('/flights/:id', async (req, res, next) => {
  try {
    const flight = await getFlightOpsById(req.params.id);
    if (!flight) return res.status(404).json({ error: 'Flight not found' });
    res.json(flight);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /operations/flights/{id}/status:
 *   patch:
 *     summary: Update flight status (staff/admin only)
 *     tags: [Flight Operations]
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
 *         description: Flight status updated
 */
router.patch('/flights/:id/status', verifyToken, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const flight = await getFlightOpsById(req.params.id);
    if (!flight) return res.status(404).json({ error: 'Flight not found' });

    const { status, delayMinutes, delayReason, departureGate, arrivalGate, alerts } = req.body;

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` });
    }

    const historyEntry = {
      previousStatus: flight.status,
      newStatus: status,
      changedBy: req.user.email,
      changedAt: new Date().toISOString(),
    };

    const updated = {
      ...flight,
      status,
      statusHistory: [...(flight.statusHistory || []), historyEntry],
      updatedAt: new Date().toISOString(),
    };

    if (delayMinutes !== undefined) updated.delayMinutes = delayMinutes;
    if (delayReason !== undefined) updated.delayReason = delayReason;
    if (departureGate) updated.departureGate = departureGate;
    if (arrivalGate) updated.arrivalGate = arrivalGate;
    if (alerts) updated.alerts = alerts;
    if (status === 'departed') updated.actualDeparture = new Date().toISOString();
    if (status === 'arrived') updated.actualArrival = new Date().toISOString();
    if (delayMinutes > 0) {
      const dep = new Date(updated.scheduledDeparture);
      dep.setMinutes(dep.getMinutes() + delayMinutes);
      updated.estimatedDeparture = dep.toISOString();

      const arr = new Date(updated.scheduledArrival);
      arr.setMinutes(arr.getMinutes() + delayMinutes);
      updated.estimatedArrival = arr.toISOString();
    }

    await updateFlightOps(updated);

    const eventPayload = {
      flightId:     updated.id,
      flightNumber: updated.flightNumber,
      origin:       updated.origin,
      destination:  updated.destination,
      status,
      delayMinutes: updated.delayMinutes || 0,
      delayReason:  updated.delayReason || null,
      updatedAt:    updated.updatedAt,
      updatedBy:    req.user.email,
    };

    if (status === 'delayed') {
      publishEvent(EVENTS.FLIGHT_DELAYED, 'flight-ops-service', { ...eventPayload, estimatedDeparture: updated.estimatedDeparture }).catch(() => {});
    } else if (status === 'cancelled') {
      publishEvent(EVENTS.FLIGHT_CANCELLED, 'flight-ops-service', eventPayload).catch(() => {});
    } else {
      publishEvent(EVENTS.FLIGHT_STATUS_CHANGED, 'flight-ops-service', eventPayload).catch(() => {});
    }

    res.json({ message: 'Flight status updated', flight: updated });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /operations/flights/{id}/gate:
 *   patch:
 *     summary: Update departure or arrival gate (staff/admin only)
 *     tags: [Flight Operations]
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
 *         description: Gate information updated
 */
router.patch('/flights/:id/gate', verifyToken, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const flight = await getFlightOpsById(req.params.id);
    if (!flight) return res.status(404).json({ error: 'Flight not found' });

    const { departureGate, arrivalGate, departureTerminal, arrivalTerminal } = req.body;
    const updated = { ...flight, updatedAt: new Date().toISOString() };

    if (departureGate) updated.departureGate = departureGate;
    if (arrivalGate) updated.arrivalGate = arrivalGate;
    if (departureTerminal) updated.departureTerminal = departureTerminal;
    if (arrivalTerminal) updated.arrivalTerminal = arrivalTerminal;
    updated.alerts = [...(flight.alerts || []), `Gate change: Departure now from Gate ${updated.departureGate}`];

    await updateFlightOps(updated);
    res.json({ message: 'Gate information updated', flight: updated });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /operations/flights/{id}/delay:
 *   post:
 *     summary: Report a flight delay (staff/admin only)
 *     tags: [Flight Operations]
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
 *         description: Delay registered
 */
router.post('/flights/:id/delay', verifyToken, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const flight = await getFlightOpsById(req.params.id);
    if (!flight) return res.status(404).json({ error: 'Flight not found' });

    const { delayMinutes, reason } = req.body;
    if (!delayMinutes || !reason) return res.status(400).json({ error: 'delayMinutes and reason are required' });

    const dep = new Date(flight.scheduledDeparture);
    dep.setMinutes(dep.getMinutes() + delayMinutes);
    const arr = new Date(flight.scheduledArrival);
    arr.setMinutes(arr.getMinutes() + delayMinutes);

    const updated = {
      ...flight,
      status: 'delayed',
      delayMinutes,
      delayReason: reason,
      estimatedDeparture: dep.toISOString(),
      estimatedArrival: arr.toISOString(),
      alerts: [...(flight.alerts || []), `Flight delayed by ${delayMinutes} minutes. Reason: ${reason}`],
      updatedAt: new Date().toISOString(),
    };

    await updateFlightOps(updated);
    res.json({ message: 'Delay registered', flightNumber: updated.flightNumber, delayMinutes, reason, estimatedDeparture: updated.estimatedDeparture, estimatedArrival: updated.estimatedArrival });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /operations/flights/{id}/history:
 *   get:
 *     summary: Get status change history for a flight (staff/admin only)
 *     tags: [Flight Operations]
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
 *         description: Status history
 */
router.get('/flights/:id/history', verifyToken, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const flight = await getFlightOpsById(req.params.id);
    if (!flight) return res.status(404).json({ error: 'Flight not found' });

    res.json({ flightId: req.params.id, flightNumber: flight.flightNumber, history: flight.statusHistory || [] });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /operations/departures/{airportCode}:
 *   get:
 *     summary: Get departure board for an airport
 *     tags: [Flight Operations]
 *     parameters:
 *       - in: path
 *         name: airportCode
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Departure board
 */
router.get('/departures/:airportCode', async (req, res, next) => {
  try {
    const all = await getAllFlightOps({ origin: req.params.airportCode });
    const departures = all.map(f => ({
      flightNumber: f.flightNumber,
      destination: f.destination,
      scheduledDeparture: f.scheduledDeparture,
      estimatedDeparture: f.estimatedDeparture,
      gate: f.departureGate,
      terminal: f.departureTerminal,
      status: f.status,
      delayMinutes: f.delayMinutes,
      alerts: f.alerts,
    }));
    res.json({ airport: req.params.airportCode.toUpperCase(), departures });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /operations/arrivals/{airportCode}:
 *   get:
 *     summary: Get arrivals board for an airport
 *     tags: [Flight Operations]
 *     parameters:
 *       - in: path
 *         name: airportCode
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Arrivals board
 */
router.get('/arrivals/:airportCode', async (req, res, next) => {
  try {
    const all = await getAllFlightOps({ destination: req.params.airportCode });
    const arrivals = all.map(f => ({
      flightNumber: f.flightNumber,
      origin: f.origin,
      scheduledArrival: f.scheduledArrival,
      estimatedArrival: f.estimatedArrival,
      gate: f.arrivalGate,
      terminal: f.arrivalTerminal,
      status: f.status,
      delayMinutes: f.delayMinutes,
      alerts: f.alerts,
    }));
    res.json({ airport: req.params.airportCode.toUpperCase(), arrivals });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
