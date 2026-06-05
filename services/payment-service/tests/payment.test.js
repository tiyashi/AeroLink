jest.mock('../../../shared/observability/cloudwatch', () => ({
  cloudWatchMiddleware: () => (req, res, next) => next(),
  sendLog: jest.fn().mockResolvedValue(undefined),
  sendMetric: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../../shared/events/publisher', () => ({
  publishEvent: jest.fn().mockResolvedValue(undefined),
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

const validPaymentMethod = {
  type: 'card',
  cardNumber: '4111111111111111',
  cardHolderName: 'Alice Passenger',
  expiryMonth: '12',
  expiryYear: '2030',
  cvv: '123',
};

describe('Payment Service — POST /payments/charge', () => {
  beforeEach(() => {
    jest.spyOn(Math, 'random').mockReturnValue(0.9);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns 401 without auth token', async () => {
    const res = await request(app).post('/payments/charge').send({
      bookingId: 'BK-001',
      amount: 450,
      paymentMethod: validPaymentMethod,
    });
    expect(res.status).toBe(401);
  });

  it('returns 400 when required fields are missing', async () => {
    const token = makeToken();
    const res = await request(app)
      .post('/payments/charge')
      .set('Authorization', `Bearer ${token}`)
      .send({ bookingId: 'BK-001' });
    expect(res.status).toBe(400);
  });

  it('returns 400 for invalid card number', async () => {
    const token = makeToken();
    const res = await request(app)
      .post('/payments/charge')
      .set('Authorization', `Bearer ${token}`)
      .send({
        bookingId: 'BK-PAY-INVALID-CARD',
        amount: 450,
        paymentMethod: { ...validPaymentMethod, cardNumber: '123456789' },
      });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid card number');
  });

  it('returns 201 for a successful payment', async () => {
    const token = makeToken();
    const res = await request(app)
      .post('/payments/charge')
      .set('Authorization', `Bearer ${token}`)
      .send({
        bookingId: 'BK-PAY-001',
        amount: 450,
        currency: 'USD',
        paymentMethod: validPaymentMethod,
      });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('succeeded');
    expect(res.body).toHaveProperty('transactionId');
    expect(res.body.maskedCard).toContain('1111');
  });

  it('returns 400 for duplicate successful payment on same booking', async () => {
    const token = makeToken();
    const payload = {
      bookingId: 'BK-PAY-DUP',
      amount: 450,
      currency: 'USD',
      paymentMethod: validPaymentMethod,
    };

    await request(app).post('/payments/charge').set('Authorization', `Bearer ${token}`).send(payload);
    const res = await request(app).post('/payments/charge').set('Authorization', `Bearer ${token}`).send(payload);
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Payment already processed');
  });
});

describe('Payment Service — GET /payments/:transactionId', () => {
  it('returns 404 for unknown transaction', async () => {
    const token = makeToken();
    const res = await request(app)
      .get('/payments/TXN-NOT-FOUND')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});

describe('Payment Service — /health', () => {
  it('returns 200 with healthy status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('healthy');
    expect(res.body.service).toBe('payment-service');
  });
});
