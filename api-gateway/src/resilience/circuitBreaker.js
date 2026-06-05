const CircuitBreaker = require('opossum');
const axios = require('axios');

// Circuit breaker options
const BREAKER_OPTIONS = {
  timeout: 8000,          // Request times out after 8 seconds
  errorThresholdPercentage: 50,  // Open circuit when 50% of requests fail
  resetTimeout: 15000,    // Try again after 15 seconds (half-open state)
  volumeThreshold: 5,     // Minimum requests before evaluating failure rate
  rollingCountTimeout: 30000,    // Rolling window of 30 seconds
};

// One circuit breaker per downstream service
const breakers = {};

function getBreaker(serviceName) {
  if (!breakers[serviceName]) {
    const breaker = new CircuitBreaker(makeRequest, { ...BREAKER_OPTIONS, name: serviceName });

    breaker.on('open', () => {
      console.error(JSON.stringify({
        level: 'warn',
        type: 'circuit_breaker',
        event: 'OPEN',
        service: serviceName,
        message: `Circuit breaker OPENED for ${serviceName} — requests will fast-fail`,
        timestamp: new Date().toISOString()
      }));
    });

    breaker.on('halfOpen', () => {
      console.log(JSON.stringify({
        level: 'info',
        type: 'circuit_breaker',
        event: 'HALF_OPEN',
        service: serviceName,
        message: `Circuit breaker HALF-OPEN for ${serviceName} — testing recovery`,
        timestamp: new Date().toISOString()
      }));
    });

    breaker.on('close', () => {
      console.log(JSON.stringify({
        level: 'info',
        type: 'circuit_breaker',
        event: 'CLOSED',
        service: serviceName,
        message: `Circuit breaker CLOSED for ${serviceName} — service recovered`,
        timestamp: new Date().toISOString()
      }));
    });

    breaker.fallback(() => ({
      __circuitOpen: true,
      error: `${serviceName} is temporarily unavailable. Please try again shortly.`,
      service: serviceName,
      retryAfterMs: BREAKER_OPTIONS.resetTimeout
    }));

    breakers[serviceName] = breaker;
  }
  return breakers[serviceName];
}

// The actual HTTP request function (wrapped by circuit breaker)
async function makeRequest({ method, url, headers, data }) {
  const response = await axios({ method, url, headers, data, validateStatus: () => true, timeout: 8000 });
  // Treat 5xx responses as failures so the circuit breaker counts them
  if (response.status >= 500) {
    throw new Error(`Upstream error: ${response.status}`);
  }
  return response;
}

// Retry with exponential backoff
async function withRetry(fn, maxRetries = 3, baseDelayMs = 200) {
  let lastError;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        const delay = baseDelayMs * Math.pow(2, attempt - 1); // 200ms, 400ms, 800ms
        console.log(JSON.stringify({
          level: 'warn',
          type: 'retry',
          attempt,
          maxRetries,
          delayMs: delay,
          error: err.message,
          timestamp: new Date().toISOString()
        }));
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
}

// Get status of all circuit breakers
function getBreakerStatus() {
  return Object.entries(breakers).map(([name, breaker]) => ({
    service: name,
    state: breaker.opened ? 'OPEN' : breaker.halfOpen ? 'HALF_OPEN' : 'CLOSED',
    stats: {
      successful: breaker.stats.successes,
      failed: breaker.stats.failures,
      rejected: breaker.stats.rejected,
      timeouts: breaker.stats.timeouts,
      percentile: breaker.stats.percentiles
    }
  }));
}

module.exports = { getBreaker, withRetry, getBreakerStatus };
