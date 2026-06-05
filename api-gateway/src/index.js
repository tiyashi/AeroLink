require('dotenv').config();
const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const { gatewayAuth } = require('./middleware/auth');
const { generalLimiter, authLimiter, paymentLimiter } = require('./middleware/rateLimiter');
const { requestLogger } = require('./middleware/logger');
const { SERVICES, forwardRequest } = require('./routes/proxy');
const { getBreakerStatus } = require('./resilience/circuitBreaker');
const { cloudWatchMiddleware, sendMetric, sendLog } = require('../../shared/observability/cloudwatch');
const { xrayMiddleware, xrayClose } = require('../../shared/observability/xray');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(...xrayMiddleware('api-gateway'));
app.use(requestLogger);
app.use(generalLimiter);
app.use(cloudWatchMiddleware('api-gateway'));

const gatewaySwaggerDoc = {
  openapi: '3.0.0',
  info: {
    title: 'AeroLink API Gateway',
    version: '1.0.0',
    description: 'Single entry point for all AeroLink platform services. See individual service Swagger docs for full endpoint details.\n\n**Service Docs:**\n- Auth: http://localhost:3001/api-docs\n- Booking: http://localhost:3002/api-docs\n- Check-in: http://localhost:3003/api-docs\n- Baggage: http://localhost:3004/api-docs\n- Flight Ops: http://localhost:3005/api-docs\n- Payment: http://localhost:3006/api-docs'
  },
  servers: [{ url: '/', description: 'API Gateway' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } }
  },
  paths: {
    '/api/auth/login':    { post: { tags: ['Auth'],       summary: 'Login — returns JWT tokens',       requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { email: { type: 'string' }, password: { type: 'string' } } } } } }, responses: { 200: { description: 'Login successful' } } } },
    '/api/auth/register': { post: { tags: ['Auth'],       summary: 'Register new user',               responses: { 201: { description: 'Registered' } } } },
    '/api/flights/search':{ get:  { tags: ['Booking'],    summary: 'Search available flights',        parameters: [{ in: 'query', name: 'origin', schema: { type: 'string' } }, { in: 'query', name: 'destination', schema: { type: 'string' } }], responses: { 200: { description: 'Flight results' } } } },
    '/api/bookings':      { post: { tags: ['Booking'],    summary: 'Create a booking',               security: [{ bearerAuth: [] }], responses: { 201: { description: 'Booking created' } } } },
    '/api/checkin':       { post: { tags: ['Check-in'],   summary: 'Online check-in',                security: [{ bearerAuth: [] }], responses: { 201: { description: 'Checked in' } } } },
    '/api/baggage/register': { post: { tags: ['Baggage'], summary: 'Register baggage',              security: [{ bearerAuth: [] }], responses: { 201: { description: 'Baggage registered' } } } },
    '/api/operations/departures/{code}': { get: { tags: ['Flight Ops'], summary: 'Departures board', parameters: [{ in: 'path', name: 'code', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Departures' } } } },
    '/api/payments/charge': { post: { tags: ['Payments'], summary: 'Process payment',               security: [{ bearerAuth: [] }], responses: { 201: { description: 'Payment successful' } } } }
  }
};

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(gatewaySwaggerDoc));

// Health check — polls all downstream services
app.get('/health', async (req, res) => {
  const axios = require('axios');

  async function checkService(url, name) {
    try {
      const r = await axios.get(`${url}/health`, { timeout: 2000 });
      return { service: name, status: r.status === 200 ? 'healthy' : 'unhealthy', url };
    } catch {
      return { service: name, status: 'unreachable', url };
    }
  }

  const checks = await Promise.all([
    checkService(SERVICES.auth,      'auth-service'),
    checkService(SERVICES.booking,   'booking-service'),
    checkService(SERVICES.checkin,   'checkin-service'),
    checkService(SERVICES.baggage,   'baggage-service'),
    checkService(SERVICES.flightOps, 'flight-ops-service'),
    checkService(SERVICES.payment,   'payment-service'),
  ]);

  const allHealthy = checks.every(c => c.status === 'healthy');
  res.status(allHealthy ? 200 : 207).json({
    gateway: 'healthy',
    timestamp: new Date().toISOString(),
    services: checks
  });
});

// Apply JWT auth to all /api routes
app.use('/api', gatewayAuth);

// Circuit breaker status endpoint
app.get('/circuit-breakers', (req, res) => {
  res.json({ timestamp: new Date().toISOString(), breakers: getBreakerStatus() });
});

// Auth routes
app.use('/api/auth', authLimiter, forwardRequest(SERVICES.auth, '/api', 'auth-service'));

// Booking routes
app.use('/api/flights',  forwardRequest(SERVICES.booking,   '/api', 'booking-service'));
app.use('/api/bookings', forwardRequest(SERVICES.booking,   '/api', 'booking-service'));

// Check-in routes
app.use('/api/checkin',  forwardRequest(SERVICES.checkin,   '/api', 'checkin-service'));

// Baggage routes
app.use('/api/baggage',  forwardRequest(SERVICES.baggage,   '/api', 'baggage-service'));

// Flight Operations routes
app.use('/api/operations', forwardRequest(SERVICES.flightOps, '/api', 'flight-ops-service'));

// Payment routes
app.use('/api/payments', paymentLimiter, forwardRequest(SERVICES.payment, '/api', 'payment-service'));

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found on API Gateway` });
});

app.use(xrayClose());

app.use((err, req, res, next) => {
  console.error(JSON.stringify({ level: 'error', message: err.message, timestamp: new Date().toISOString() }));
  sendLog('api-gateway', 'error', err.message, { stack: err.stack }).catch(() => {});
  res.status(500).json({ error: 'Internal gateway error' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`AeroLink API Gateway running on http://localhost:${PORT}`);
    console.log(`Gateway Swagger docs: http://localhost:${PORT}/api-docs`);
    console.log(`System health check:  http://localhost:${PORT}/health`);
  });
}

module.exports = app;
