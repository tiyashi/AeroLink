jest.mock('../../../shared/observability/cloudwatch', () => ({
  cloudWatchMiddleware: () => (req, res, next) => next(),
  sendLog: jest.fn().mockResolvedValue(undefined),
  sendMetric: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('aws-xray-sdk', () => ({
  config: jest.fn(),
  setLogger: jest.fn(),
  setDaemonAddress: jest.fn(),
  express: { openSegment: () => (req, res, next) => next(), closeSegment: () => (err, req, res, next) => next() },
  resolveSegment: jest.fn().mockReturnValue(null),
  middleware: { processHeaders: jest.fn().mockReturnValue({ trace_id: 'test' }) },
  plugins: { EC2Plugin: {} },
}));

const request = require('supertest');
const app = require('../src/index');

describe('Flight Ops Service — GET /operations/departures/:airportCode', () => {
  it('returns 200 with departures for LHR', async () => {
    const res = await request(app).get('/operations/departures/LHR');
    expect(res.status).toBe(200);
    expect(res.body.airport).toBe('LHR');
    expect(Array.isArray(res.body.departures)).toBe(true);
    expect(res.body.departures.length).toBeGreaterThan(0);
  });

  it('returns 200 with empty departures for unknown airport', async () => {
    const res = await request(app).get('/operations/departures/XYZ');
    expect(res.status).toBe(200);
    expect(res.body.airport).toBe('XYZ');
    expect(res.body.departures.length).toBe(0);
  });

  it('each departure entry has expected fields', async () => {
    const res = await request(app).get('/operations/departures/LHR');
    const dep = res.body.departures[0];
    expect(dep).toHaveProperty('flightNumber');
    expect(dep).toHaveProperty('destination');
    expect(dep).toHaveProperty('scheduledDeparture');
    expect(dep).toHaveProperty('gate');
    expect(dep).toHaveProperty('status');
  });
});

describe('Flight Ops Service — GET /operations/arrivals/:airportCode', () => {
  it('returns 200 with arrivals for JFK', async () => {
    const res = await request(app).get('/operations/arrivals/JFK');
    expect(res.status).toBe(200);
    expect(res.body.airport).toBe('JFK');
    expect(Array.isArray(res.body.arrivals)).toBe(true);
  });

  it('returns 200 with empty arrivals for unknown airport', async () => {
    const res = await request(app).get('/operations/arrivals/ZZZ');
    expect(res.status).toBe(200);
    expect(res.body.arrivals.length).toBe(0);
  });
});

describe('Flight Ops Service — GET /operations/flights/:id', () => {
  it('returns 200 for an existing flight ID', async () => {
    const res = await request(app).get('/operations/flights/FL-001');
    expect(res.status).toBe(200);
    expect(res.body.id).toBe('FL-001');
  });

  it('returns 404 for a non-existent flight ID', async () => {
    const res = await request(app).get('/operations/flights/FL-999');
    expect(res.status).toBe(404);
  });
});

describe('Flight Ops Service — /health', () => {
  it('returns 200 with healthy status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('healthy');
    expect(res.body.service).toBe('flight-ops-service');
  });
});
