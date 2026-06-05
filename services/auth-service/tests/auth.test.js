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

describe('Auth Service — /auth/login', () => {
  it('returns 200 and accessToken with valid credentials', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'alice@example.com', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('accessToken');
    expect(res.body).toHaveProperty('refreshToken');
    expect(res.body.user.email).toBe('alice@example.com');
  });

  it('returns 401 with wrong password', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'alice@example.com', password: 'wrongpassword' });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid credentials');
  });

  it('returns 401 for non-existent email', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'nobody@nowhere.com', password: 'anypass' });
    expect(res.status).toBe(401);
  });

  it('returns 400 when email is missing', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ password: 'password123' });
    expect(res.status).toBe(400);
  });

  it('returns 400 when password is missing', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'alice@example.com' });
    expect(res.status).toBe(400);
  });
});

describe('Auth Service — /auth/register', () => {
  it('returns 201 when registering a new user', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ name: 'New User', email: 'newuser@test.com', password: 'newpass123' });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('userId');
  });

  it('returns 409 for duplicate email', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ name: 'Alice Again', email: 'alice@example.com', password: 'password123' });
    expect(res.status).toBe(409);
  });

  it('returns 400 when name is missing', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'missing@test.com', password: 'pass123' });
    expect(res.status).toBe(400);
  });
});

describe('Auth Service — /auth/validate', () => {
  it('returns 400 when token is missing', async () => {
    const res = await request(app).post('/auth/validate').send({});
    expect(res.status).toBe(400);
  });

  it('returns 403 for an invalid token', async () => {
    const res = await request(app)
      .post('/auth/validate')
      .send({ token: 'this.is.invalid' });
    expect(res.status).toBe(403);
    expect(res.body.valid).toBe(false);
  });

  it('returns 200 with valid: true for a real token', async () => {
    const login = await request(app)
      .post('/auth/login')
      .send({ email: 'bob@aerolink.com', password: 'staffpass456' });
    const token = login.body.accessToken;

    const res = await request(app).post('/auth/validate').send({ token });
    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(true);
    expect(res.body.user.email).toBe('bob@aerolink.com');
  });
});

describe('Auth Service — /health', () => {
  it('returns 200 with healthy status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('healthy');
    expect(res.body.service).toBe('auth-service');
  });
});
