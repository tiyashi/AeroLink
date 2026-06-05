/**
 * Canonical event type constants used across all AeroLink microservices.
 * Source = which service publishes the event.
 * Consumers = which services subscribe and react.
 */
const EVENTS = {
  // Booking Service publishes
  BOOKING_CREATED:    'booking.created',    // → checkin-service, payment-service
  BOOKING_CANCELLED:  'booking.cancelled',  // → checkin-service, baggage-service, payment-service

  // Payment Service publishes
  PAYMENT_SUCCEEDED:  'payment.succeeded',  // → booking-service (confirm), baggage-service (unlock)
  PAYMENT_FAILED:     'payment.failed',     // → booking-service (cancel)

  // Flight Operations Service publishes
  FLIGHT_DELAYED:     'flight.delayed',     // → checkin-service, booking-service
  FLIGHT_CANCELLED:   'flight.cancelled',   // → booking-service, checkin-service, baggage-service
  FLIGHT_STATUS_CHANGED: 'flight.status_changed', // → all services

  // Check-in Service publishes
  CHECKIN_COMPLETED:  'checkin.completed',  // → baggage-service (prepare slots)
};

module.exports = { EVENTS };
