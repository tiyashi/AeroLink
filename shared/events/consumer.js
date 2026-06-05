const { SQSClient, ReceiveMessageCommand, DeleteMessageCommand } = require('@aws-sdk/client-sqs');

const REGION = process.env.AWS_REGION || 'us-east-1';
const client = new SQSClient({ region: REGION });

/**
 * Start a long-polling SQS consumer loop.
 *
 * @param {string}   queueUrl  - Full SQS queue URL
 * @param {Function} handler   - async (eventType, detail, rawMessage) => void
 * @param {object}   [opts]
 * @param {number}   [opts.pollIntervalMs=1000]  - Delay between polls when queue is empty
 * @param {number}   [opts.waitTimeSeconds=20]   - SQS long-poll wait time (max 20)
 * @param {number}   [opts.maxMessages=10]       - Messages per poll
 */
function startConsumer(queueUrl, handler, opts = {}) {
  const { pollIntervalMs = 1000, waitTimeSeconds = 20, maxMessages = 10 } = opts;

  let running = true;

  async function poll() {
    while (running) {
      try {
        const response = await client.send(new ReceiveMessageCommand({
          QueueUrl:            queueUrl,
          MaxNumberOfMessages: maxMessages,
          WaitTimeSeconds:     waitTimeSeconds,
          AttributeNames:      ['All'],
        }));

        const messages = response.Messages || [];

        for (const msg of messages) {
          try {
            // EventBridge wraps the payload in an SNS-style envelope when routed via SQS
            const outer  = JSON.parse(msg.Body);
            // EventBridge → SQS: body is the EventBridge event JSON directly
            const detail     = typeof outer.detail === 'string' ? JSON.parse(outer.detail) : (outer.detail || outer);
            const eventType  = outer['detail-type'] || detail._eventType || 'unknown';

            await handler(eventType, detail, msg);

            // Delete only after successful processing
            await client.send(new DeleteMessageCommand({
              QueueUrl:      queueUrl,
              ReceiptHandle: msg.ReceiptHandle,
            }));

            console.log(JSON.stringify({ level: 'info', message: 'Event processed', eventType }));
          } catch (handlerErr) {
            console.error(JSON.stringify({ level: 'error', message: 'Event handler error', error: handlerErr.message }));
            // Message stays in queue → will be retried / sent to DLQ
          }
        }

        if (messages.length === 0) {
          await new Promise(r => setTimeout(r, pollIntervalMs));
        }
      } catch (pollErr) {
        console.error(JSON.stringify({ level: 'error', message: 'SQS poll error', error: pollErr.message }));
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  }

  poll();

  return {
    stop() { running = false; },
  };
}

module.exports = { startConsumer };
