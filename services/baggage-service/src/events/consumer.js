/**
 * Baggage Service — SQS event consumer.
 * Listens for: checkin.completed, booking.cancelled, flight.cancelled, payment.succeeded
 */
const { startConsumer } = require('../../../../shared/events/consumer');
const { EVENTS } = require('../../../../shared/events/eventTypes');
const { baggage } = require('../data/baggage');

const QUEUE_URL = process.env.BAGGAGE_QUEUE_URL;

function handleEvent(eventType, detail) {
  switch (eventType) {
    case EVENTS.CHECKIN_COMPLETED:
      // Passenger has checked in — baggage registration is now open
      console.log(JSON.stringify({
        level: 'info',
        event: eventType,
        message: `Check-in confirmed for booking ${detail.bookingId} — baggage registration now open`,
        bookingId:      detail.bookingId,
        flightId:       detail.flightId,
        passengerCount: detail.passengerCount,
        seats:          detail.seats,
      }));
      break;

    case EVENTS.PAYMENT_SUCCEEDED:
      // Payment cleared — baggage allowance is fully unlocked
      console.log(JSON.stringify({
        level: 'info',
        event: eventType,
        message: `Payment ${detail.transactionId} confirmed — baggage allowance active for booking ${detail.bookingId}`,
        bookingId:     detail.bookingId,
        transactionId: detail.transactionId,
      }));
      break;

    case EVENTS.BOOKING_CANCELLED:
      // Cancel and release any registered baggage for this booking
      const toCancel = baggage.filter(b => b.bookingId === detail.bookingId && b.status !== 'cancelled');
      toCancel.forEach(b => {
        b.status = 'cancelled';
        b.cancelledAt = new Date().toISOString();
        b.cancellationReason = 'Booking cancelled';
      });
      console.log(JSON.stringify({
        level: 'info',
        event: eventType,
        message: `Cancelled ${toCancel.length} baggage items for booking ${detail.bookingId}`,
        bookingId: detail.bookingId,
      }));
      break;

    case EVENTS.FLIGHT_CANCELLED:
      // Release all baggage for the cancelled flight
      const flightBaggage = baggage.filter(b => b.flightId === detail.flightId && b.status !== 'cancelled');
      flightBaggage.forEach(b => {
        b.status = 'cancelled';
        b.cancelledAt = new Date().toISOString();
        b.cancellationReason = 'Flight cancelled';
      });
      console.log(JSON.stringify({
        level: 'warn',
        event: eventType,
        message: `Released ${flightBaggage.length} baggage items for cancelled flight ${detail.flightNumber}`,
        flightId: detail.flightId,
      }));
      break;

    default:
      console.log(JSON.stringify({ level: 'debug', event: eventType, message: 'Unhandled event type' }));
  }
}

function startBaggageConsumer() {
  if (!QUEUE_URL) {
    console.log(JSON.stringify({ level: 'warn', message: 'BAGGAGE_QUEUE_URL not set — event consumer disabled' }));
    return;
  }

  console.log(JSON.stringify({ level: 'info', message: 'Baggage event consumer started', queueUrl: QUEUE_URL }));
  startConsumer(QUEUE_URL, async (eventType, detail) => handleEvent(eventType, detail));
}

module.exports = { startBaggageConsumer };
