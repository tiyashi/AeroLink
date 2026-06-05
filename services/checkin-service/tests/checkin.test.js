jest.mock('../../../shared/observability/cloudwatch', () => ({
  cloudWatchMiddleware: () => (req, res, next) => next(),
  sendLog: jest.fn().mockResolvedValue(undefined),
  sendMetric: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../../shared/events/publisher', () => ({
  publishEvent: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../src/events/consumer', () => ({
  startCheckinConsumer: jest.fn(),
}));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/index');

const JWT_SECRET = 'test-jwt-secret';

function makeToken(role = 'passenger') {
  return jwt.sign(
    { id: 'usr-001', email: 'alice@example.com', role, name: 'Alice' },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
}

describe('Check-in Service — GET /checkin/seats/:flightId', () => {
  it('returns 200 with a full seat map', async () => {
    const res = await request(app).get('/checkin/seats/FL-001');
    expect(res.status).toBe(200);
    expect(res.body.flightId).toBe('FL-001');
    expect(res.body.totalSeats).toBe(300);
    expect(Array.isArray(res.body.seats)).toBe(true);
  });
});

describe('Check-in Service — POST /checkin', () => {
  it('returns 401 without auth token', async () => {
    const res = await request(app).post('/checkin').send({
      bookingId: 'BK-001',
      flightId: 'FL-001',
      passengers: [{ name: 'Alice', passportNumber: 'P123' }],
    });
    expect(res.status).toBe(401);
  });

  it('returns 400 when required fields are missing', async () => {
    const token = makeToken();
    const res = await request(app)
      .post('/checkin')
      .set('Authorization', `Bearer ${token}`)
      .send({ bookingId: 'BK-001' });
    expect(res.status).toBe(400);
  });

  it('returns 201 and boarding passes with valid request', async () => {
    const token = makeToken();
    const res = await request(app)
      .post('/checkin')
      .set('Authorization', `Bearer ${token}`)
      .send({
        bookingId: 'BK-CHECKIN-001',
        flightId: 'FL-001',
        passengers: [{ name: 'Alice Passenger', passportNumber: 'P123456', seatNumber: '21A' }],
      });
    expect(res.status).toBe(201);
    expect(res.body.checkin.status).toBe('checked_in');
    expect(res.body.checkin.boardingPasses[0].seatNumber).toBe('21A');
  });

  it('returns 400 when checking in the same booking twice', async () => {
    const token = makeToken();
    const payload = {
      bookingId: 'BK-CHECKIN-DUP',
      flightId: 'FL-002',
      passengers: [{ name: 'Alice Passenger', passportNumber: 'P123456', seatNumber: '22A' }],
    };

    await request(app).post('/checkin').set('Authorization', `Bearer ${token}`).send(payload);
    const res = await request(app).post('/checkin').set('Authorization', `Bearer ${token}`).send(payload);
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Already checked in');
  });
});

describe('Check-in Service — GET /checkin/:bookingId', () => {
  it('returns 404 for a booking with no check-in', async () => {
    const token = makeToken();
    const res = await request(app)
      .get('/checkin/BK-NOT-CHECKED-IN')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});

describe('Check-in Service — /health', () => {
  it('returns 200 with healthy status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('healthy');
    expect(res.body.service).toBe('checkin-service');
  });
});
