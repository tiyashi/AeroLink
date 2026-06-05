/**
 * Check-in Service — SQS event consumer.
 * Listens for: booking.created, booking.cancelled, flight.delayed, flight.cancelled
 */
const { startConsumer } = require('../../../../shared/events/consumer');
const { EVENTS } = require('../../../../shared/events/eventTypes');
const { checkins } = require('../data/checkins');

const QUEUE_URL = process.env.CHECKIN_QUEUE_URL;

function handleEvent(eventType, detail) {
  switch (eventType) {
    case EVENTS.BOOKING_CREATED:
      // Pre-register the booking so check-in knows it exists
      console.log(JSON.stringify({
        level: 'info',
        event: eventType,
        message: `Booking ${detail.bookingId} created — check-in window will open 24h before departure`,
        bookingId: detail.bookingId,
        flightId:  detail.flightId,
        departure: detail.departureTime,
      }));
      break;

    case EVENTS.BOOKING_CANCELLED:
      // Cancel any existing check-in for this booking
      const existing = checkins.find(c => c.bookingId === detail.bookingId && c.status === 'checked_in');
      if (existing) {
        existing.status = 'cancelled';
        existing.cancelledAt = new Date().toISOString();
        existing.cancellationReason = 'Booking cancelled';
        console.log(JSON.stringify({
          level: 'info',
          event: eventType,
          message: `Check-in ${existing.id} auto-cancelled due to booking cancellation`,
          checkinId: existing.id,
          bookingId: detail.bookingId,
        }));
      }
      break;

    case EVENTS.FLIGHT_DELAYED:
      // Flag all check-ins for this flight with a delay alert
      const affectedCheckins = checkins.filter(c => c.flightId === detail.flightId && c.status === 'checked_in');
      affectedCheckins.forEach(c => {
        c.alerts = c.alerts || [];
        c.alerts.push({
          type: 'delay',
          message: `Flight delayed by ${detail.delayMinutes} minutes. New departure: ${detail.estimatedDeparture}`,
          issuedAt: new Date().toISOString(),
        });
      });
      console.log(JSON.stringify({
        level: 'warn',
        event: eventType,
        message: `Flight ${detail.flightNumber} delayed — alerted ${affectedCheckins.length} checked-in passengers`,
        flightId: detail.flightId,
        delayMinutes: detail.delayMinutes,
      }));
      break;

    case EVENTS.FLIGHT_CANCELLED:
      // Cancel all check-ins for the cancelled flight
      const cancelledCheckins = checkins.filter(c => c.flightId === detail.flightId && c.status === 'checked_in');
      cancelledCheckins.forEach(c => {
        c.status = 'cancelled';
        c.cancelledAt = new Date().toISOString();
        c.cancellationReason = 'Flight cancelled';
      });
      console.log(JSON.stringify({
        level: 'warn',
        event: eventType,
        message: `Flight ${detail.flightNumber} cancelled — ${cancelledCheckins.length} check-ins revoked`,
        flightId: detail.flightId,
      }));
      break;

    default:
      console.log(JSON.stringify({ level: 'debug', event: eventType, message: 'Unhandled event type' }));
  }
}

function startCheckinConsumer() {
  if (!QUEUE_URL) {
    console.log(JSON.stringify({ level: 'warn', message: 'CHECKIN_QUEUE_URL not set — event consumer disabled' }));
    return;
  }

  console.log(JSON.stringify({ level: 'info', message: 'Check-in event consumer started', queueUrl: QUEUE_URL }));
  startConsumer(QUEUE_URL, async (eventType, detail) => handleEvent(eventType, detail));
}

module.exports = { startCheckinConsumer };
