const axios = require('axios');
const { getBreaker, withRetry } = require('../resilience/circuitBreaker');

const SERVICES = {
  auth:      process.env.AUTH_SERVICE_URL       || 'http://localhost:3001',
  booking:   process.env.BOOKING_SERVICE_URL    || 'http://localhost:3002',
  checkin:   process.env.CHECKIN_SERVICE_URL    || 'http://localhost:3003',
  baggage:   process.env.BAGGAGE_SERVICE_URL    || 'http://localhost:3004',
  flightOps: process.env.FLIGHT_OPS_SERVICE_URL || 'http://localhost:3005',
  payment:   process.env.PAYMENT_SERVICE_URL    || 'http://localhost:3006',
};

// Forward a request to a downstream service with circuit breaker + retry
function forwardRequest(targetBase, stripPrefix, serviceName) {
  const breaker = getBreaker(serviceName);

  return async (req, res) => {
    const downstreamPath = req.originalUrl.replace(stripPrefix, '');
    const url = `${targetBase}${downstreamPath}`;

    const forwardHeaders = { ...req.headers };
    delete forwardHeaders['host'];
    delete forwardHeaders['content-length'];

    const requestFn = () => breaker.fire({
      method: req.method,
      url,
      headers: forwardHeaders,
      data: req.body && Object.keys(req.body).length > 0 ? req.body : undefined
    });

    try {
      // Use retry only for GET requests (idempotent) — don't retry POST/PATCH/DELETE
      const response = req.method === 'GET'
        ? await withRetry(requestFn, 3)
        : await requestFn();

      // Circuit breaker fallback returns a plain object, not an axios response
      if (response && response.__circuitOpen) {
        return res.status(503).json({
          error: response.error,
          service: response.service,
          retryAfterMs: response.retryAfterMs
        });
      }

      return res.status(response.status).json(response.data);
    } catch (err) {
      console.error(JSON.stringify({
        level: 'error',
        type: 'proxy_error',
        service: serviceName,
        url,
        message: err.message,
        timestamp: new Date().toISOString()
      }));

      return res.status(503).json({
        error: 'Service temporarily unavailable',
        service: serviceName,
        detail: err.message
      });
    }
  };
}

module.exports = { SERVICES, forwardRequest };
