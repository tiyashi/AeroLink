jest.mock('../../shared/observability/cloudwatch', () => ({
  cloudWatchMiddleware: () => (req, res, next) => next(),
  sendLog: jest.fn().mockResolvedValue(undefined),
  sendMetric: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../shared/observability/xray', () => ({
  xrayMiddleware: () => [(req, res, next) => next()],
  xrayClose: () => (err, req, res, next) => next(),
}));

jest.mock('../src/routes/proxy', () => ({
  SERVICES: {
    auth: 'http://auth-service:3001',
    booking: 'http://booking-service:3002',
    checkin: 'http://checkin-service:3003',
    baggage: 'http://baggage-service:3004',
    flightOps: 'http://flight-ops-service:3005',
    payment: 'http://payment-service:3006',
  },
  forwardRequest: jest.fn((targetBase, stripPrefix, serviceName) => (req, res) => {
    res.status(200).json({ proxied: true, service: serviceName, path: req.originalUrl });
  }),
}));

jest.mock('../src/resilience/circuitBreaker', () => ({
  getBreakerStatus: jest.fn(() => [
    { service: 'auth-service', state: 'CLOSED', stats: { successful: 1, failed: 0 } },
  ]),
}));

jest.mock('axios');

const request = require('supertest');
const axios = require('axios');
const app = require('../src/index');

describe('API Gateway — /health', () => {
  it('returns 200 when all downstream services are healthy', async () => {
    axios.get.mockResolvedValue({ status: 200 });

    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.gateway).toBe('healthy');
    expect(res.body.services).toHaveLength(6);
    expect(res.body.services.every(s => s.status === 'healthy')).toBe(true);
  });

  it('returns 207 when a downstream service is unreachable', async () => {
    axios.get.mockImplementation(url => {
      if (url.includes('booking-service')) return Promise.reject(new Error('down'));
      return Promise.resolve({ status: 200 });
    });

    const res = await request(app).get('/health');

    expect(res.status).toBe(207);
    expect(res.body.services.some(s => s.status === 'unreachable')).toBe(true);
  });
});

describe('API Gateway — auth and proxy routing', () => {
  it('rejects protected routes without a JWT token', async () => {
    const res = await request(app).post('/api/bookings').send({});
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Access token required');
  });

  it('allows public flight search route through the proxy', async () => {
    const res = await request(app).get('/api/flights/search?origin=LHR');
    expect(res.status).toBe(200);
    expect(res.body.proxied).toBe(true);
    expect(res.body.service).toBe('booking-service');
  });

  it('returns 404 for unknown gateway routes', async () => {
    const res = await request(app).get('/unknown-route');
    expect(res.status).toBe(404);
  });
});

describe('API Gateway — circuit breaker status', () => {
  it('returns circuit breaker states', async () => {
    const res = await request(app).get('/circuit-breakers');
    expect(res.status).toBe(200);
    expect(res.body.breakers[0].service).toBe('auth-service');
    expect(res.body.breakers[0].state).toBe('CLOSED');
  });
});
