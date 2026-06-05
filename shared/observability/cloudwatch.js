const { CloudWatchLogsClient, CreateLogGroupCommand, CreateLogStreamCommand, PutLogEventsCommand, DescribeLogStreamsCommand } = require('@aws-sdk/client-cloudwatch-logs');
const { CloudWatchClient, PutMetricDataCommand } = require('@aws-sdk/client-cloudwatch');

const REGION = process.env.AWS_REGION || 'us-east-1';
const LOG_GROUP = '/aerolink/microservices';

const logsClient = new CloudWatchLogsClient({ region: REGION });
const metricsClient = new CloudWatchClient({ region: REGION });

// Sequence token cache per log stream
const sequenceTokens = {};

async function ensureLogGroup(logStreamName) {
  try {
    await logsClient.send(new CreateLogGroupCommand({ logGroupName: LOG_GROUP }));
  } catch (e) {
    if (e.name !== 'ResourceAlreadyExistsException') throw e;
  }
  try {
    await logsClient.send(new CreateLogStreamCommand({ logGroupName: LOG_GROUP, logStreamName }));
  } catch (e) {
    if (e.name !== 'ResourceAlreadyExistsException') throw e;
  }
}

async function getSequenceToken(logStreamName) {
  if (sequenceTokens[logStreamName]) return sequenceTokens[logStreamName];
  const res = await logsClient.send(new DescribeLogStreamsCommand({
    logGroupName: LOG_GROUP,
    logStreamNamePrefix: logStreamName,
    limit: 1
  }));
  const stream = res.logStreams?.[0];
  return stream?.uploadSequenceToken || null;
}

// Send structured log events to CloudWatch Logs
async function sendLog(serviceName, level, message, extra = {}) {
  const logStreamName = serviceName;
  try {
    await ensureLogGroup(logStreamName);
    const token = await getSequenceToken(logStreamName);

    const event = {
      timestamp: Date.now(),
      message: JSON.stringify({ level, service: serviceName, message, ...extra, timestamp: new Date().toISOString() })
    };

    const params = {
      logGroupName: LOG_GROUP,
      logStreamName,
      logEvents: [event]
    };
    if (token) params.sequenceToken = token;

    const result = await logsClient.send(new PutLogEventsCommand(params));
    sequenceTokens[logStreamName] = result.nextSequenceToken;
  } catch (err) {
    // Fail silently — never let monitoring break the app
    console.error(`[CloudWatch] Failed to send log: ${err.message}`);
  }
}

// Send custom metrics to CloudWatch
async function sendMetric(serviceName, metricName, value, unit = 'Count') {
  try {
    await metricsClient.send(new PutMetricDataCommand({
      Namespace: 'AeroLink/Microservices',
      MetricData: [{
        MetricName: metricName,
        Dimensions: [{ Name: 'ServiceName', Value: serviceName }],
        Value: value,
        Unit: unit,
        Timestamp: new Date()
      }]
    }));
  } catch (err) {
    console.error(`[CloudWatch] Failed to send metric: ${err.message}`);
  }
}

// Express middleware — records request count, latency, and error rate per service
function cloudWatchMiddleware(serviceName) {
  return (req, res, next) => {
    const start = Date.now();

    res.on('finish', () => {
      const latency = Date.now() - start;
      const isError = res.statusCode >= 400;

      // Fire and forget — don't await
      sendMetric(serviceName, 'RequestCount', 1);
      sendMetric(serviceName, 'Latency', latency, 'Milliseconds');
      if (isError) sendMetric(serviceName, 'ErrorCount', 1);

      sendLog(serviceName, isError ? 'error' : 'info', `${req.method} ${req.path}`, {
        statusCode: res.statusCode,
        latencyMs: latency,
        method: req.method,
        path: req.path
      });
    });

    next();
  };
}

module.exports = { sendLog, sendMetric, cloudWatchMiddleware };
