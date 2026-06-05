jest.mock('../../../shared/observability/cloudwatch', () => ({
  cloudWatchMiddleware: () => (req, res, next) => next(),
  sendLog: jest.fn().mockResolvedValue(undefined),
  sendMetric: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../../shared/events/publisher', () => ({
  publishEvent: jest.fn().mockResolvedValue(undefined),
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

const JWT_SECRET = 'test-jwt-secret';
const jwt = require('jsonwebtoken');

function makeToken(role = 'passenger') {
  return jwt.sign(
    { id: 'usr-001', email: 'alice@example.com', role, name: 'Alice' },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
}

describe('Booking Service — GET /flights/search', () => {
  it('returns 200 with a list of flights', async () => {
    const res = await request(app).get('/flights/search');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('count');
    expect(res.body).toHaveProperty('flights');
    expect(Array.isArray(res.body.flights)).toBe(true);
  });

  it('filters flights by origin LHR', async () => {
    const res = await request(app).get('/flights/search?origin=LHR');
    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThan(0);
    res.body.flights.forEach(f => expect(f.origin).toBe('LHR'));
  });

  it('returns count 0 for an origin with no flights', async () => {
    const res = await request(app).get('/flights/search?origin=XYZ');
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(0);
  });
});

describe('Booking Service — GET /flights/:id', () => {
  it('returns 200 for an existing flight', async () => {
    const res = await request(app).get('/flights/FL-001');
    expect(res.status).toBe(200);
    expect(res.body.id).toBe('FL-001');
  });

  it('returns 404 for a non-existent flight', async () => {
    const res = await request(app).get('/flights/FL-999');
    expect(res.status).toBe(404);
  });
});

describe('Booking Service — POST /bookings', () => {
  it('returns 401 without auth token', async () => {
    const res = await request(app).post('/bookings').send({
      flightId: 'FL-001',
      passengers: [{ name: 'Alice', passportNumber: 'P123' }],
      cabinClass: 'economy',
    });
    expect(res.status).toBe(401);
  });

  it('returns 201 with valid token and available flight', async () => {
    const token = makeToken();
    const res = await request(app)
      .post('/bookings')
      .set('Authorization', `Bearer ${token}`)
      .set('x-user-id', 'usr-001')
      .set('x-user-role', 'passenger')
      .send({
        flightId: 'FL-001',
        passengers: [{ name: 'Alice', passportNumber: 'P123456' }],
        cabinClass: 'economy',
      });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('booking');
    expect(res.body.booking).toHaveProperty('id');
    expect(res.body.booking.status).toBe('confirmed');
  });

  it('returns 404 for a non-existent flight', async () => {
    const token = makeToken();
    const res = await request(app)
      .post('/bookings')
      .set('Authorization', `Bearer ${token}`)
      .set('x-user-id', 'usr-001')
      .send({
        flightId: 'FL-INVALID',
        passengers: [{ name: 'Alice', passportNumber: 'P123' }],
      });
    expect(res.status).toBe(404);
  });

  it('returns 400 when passengers array is missing', async () => {
    const token = makeToken();
    const res = await request(app)
      .post('/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({ flightId: 'FL-001' });
    expect(res.status).toBe(400);
  });
});

describe('Booking Service — /health', () => {
  it('returns 200 with healthy status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('healthy');
    expect(res.body.service).toBe('booking-service');
  });
});
