const { EventBridgeClient, PutEventsCommand } = require('@aws-sdk/client-eventbridge');

const REGION    = process.env.AWS_REGION    || 'us-east-1';
const EVENT_BUS = process.env.EVENT_BUS_NAME || 'aerolink-events';

const client = new EventBridgeClient({ region: REGION });

/**
 * Publish an event to the AeroLink EventBridge bus.
 *
 * @param {string} eventType  - One of the EVENTS constants (e.g. 'booking.created')
 * @param {string} source     - Originating service (e.g. 'booking-service')
 * @param {object} detail     - Event payload (serialised as JSON)
 */
async function publishEvent(eventType, source, detail) {
  const entry = {
    EventBusName: EVENT_BUS,
    Source:       `aerolink.${source}`,
    DetailType:   eventType,
    Detail:       JSON.stringify({ ...detail, _eventType: eventType, _publishedAt: new Date().toISOString() }),
    Time:         new Date(),
  };

  try {
    const result = await client.send(new PutEventsCommand({ Entries: [entry] }));
    const failed = result.FailedEntryCount || 0;
    if (failed > 0) {
      console.error(JSON.stringify({ level: 'error', message: 'EventBridge publish failed', eventType, failed }));
    } else {
      console.log(JSON.stringify({ level: 'info', message: 'Event published', eventType, source, eventId: result.Entries[0].EventId }));
    }
    return result;
  } catch (err) {
    // Non-fatal: log and continue so a missing event bus never crashes a service
    console.error(JSON.stringify({ level: 'error', message: 'EventBridge error', eventType, error: err.message }));
  }
}

module.exports = { publishEvent };
