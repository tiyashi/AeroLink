jest.mock('../../../shared/observability/cloudwatch', () => ({
  cloudWatchMiddleware: () => (req, res, next) => next(),
  sendLog: jest.fn().mockResolvedValue(undefined),
  sendMetric: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../../shared/events/consumer', () => ({
  startBaggageConsumer: jest.fn(),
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

describe('Baggage Service — GET /baggage/track/:tagNumber', () => {
  it('returns 404 for a non-existent tag', async () => {
    const res = await request(app).get('/baggage/track/AE-NONEXISTENT');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Baggage tag not found');
  });

  it('returns 404 for any unknown tag number', async () => {
    const res = await request(app).get('/baggage/track/TAG-000000');
    expect(res.status).toBe(404);
  });
});

describe('Baggage Service — POST /baggage/register', () => {
  it('returns 401 without auth token', async () => {
    const res = await request(app).post('/baggage/register').send({
      bookingId: 'BK-001',
      flightId: 'FL-001',
      items: [{ description: 'Suitcase', weightKg: 23 }],
    });
    expect(res.status).toBe(401);
  });

  it('returns 400 when required fields are missing', async () => {
    const token = makeToken();
    const res = await request(app)
      .post('/baggage/register')
      .set('Authorization', `Bearer ${token}`)
      .set('x-user-id', 'usr-001')
      .send({ bookingId: 'BK-001' });
    expect(res.status).toBe(400);
  });

  it('returns 201 and tag numbers with valid request', async () => {
    const token = makeToken();
    const res = await request(app)
      .post('/baggage/register')
      .set('Authorization', `Bearer ${token}`)
      .set('x-user-id', 'usr-001')
      .send({
        bookingId: 'BK-TEST-001',
        flightId: 'FL-001',
        items: [{ description: 'Suitcase', weightKg: 20 }],
      });
    expect(res.status).toBe(201);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items[0]).toHaveProperty('tagNumber');
  });
});

describe('Baggage Service — GET /baggage/track/:tagNumber after register', () => {
  it('returns 200 for a tag that was just registered', async () => {
    const token = makeToken();

    const reg = await request(app)
      .post('/baggage/register')
      .set('Authorization', `Bearer ${token}`)
      .set('x-user-id', 'usr-001')
      .send({
        bookingId: 'BK-TRACK-TEST',
        flightId: 'FL-002',
        items: [{ description: 'Backpack', weightKg: 10 }],
      });
    const tag = reg.body.items[0].tagNumber;

    const track = await request(app).get(`/baggage/track/${tag}`);
    expect(track.status).toBe(200);
    expect(track.body.tagNumber).toBe(tag);
    expect(track.body.currentStatus).toBe('registered');
  });
});

describe('Baggage Service — /health', () => {
  it('returns 200 with healthy status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('healthy');
    expect(res.body.service).toBe('baggage-service');
  });
});
