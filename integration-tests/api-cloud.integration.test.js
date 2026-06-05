const { execSync } = require('child_process');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';

async function request(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });

  const text = await response.text();
  const body = text ? JSON.parse(text) : {};
  return { status: response.status, body };
}

async function login() {
  const res = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'alice@example.com', password: 'password123' }),
  });
  expect(res.status).toBe(200);
  expect(res.body).toHaveProperty('accessToken');
  return res.body.accessToken;
}

describe('Integration Test — API Gateway and Microservices', () => {
  let token;
  let flightId;
  let bookingId;
  let baggageTag;

  it('checks API Gateway health and downstream service connectivity', async () => {
    const res = await request('/health');

    expect([200, 207]).toContain(res.status);
    expect(res.body.gateway).toBe('healthy');
    expect(res.body.services).toHaveLength(6);
    expect(res.body.services.map(s => s.service)).toEqual(
      expect.arrayContaining([
        'auth-service',
        'booking-service',
        'checkin-service',
        'baggage-service',
        'flight-ops-service',
        'payment-service',
      ])
    );
  });

  it('logs in through the API Gateway and receives a JWT token', async () => {
    token = await login();
    expect(typeof token).toBe('string');
  });

  it('searches flights through the API Gateway and Booking Service', async () => {
    const res = await request('/api/flights/search?origin=LHR');

    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThan(0);
    expect(Array.isArray(res.body.flights)).toBe(true);
    flightId = res.body.flights[0].id;
  });

  it('creates a booking through the API Gateway and Booking Service', async () => {
    const res = await request('/api/bookings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        flightId,
        cabinClass: 'economy',
        passengers: [{ name: 'Alice Passenger', passportNumber: `P${Date.now()}` }],
      }),
    });

    expect(res.status).toBe(201);
    expect(res.body.booking.status).toBe('confirmed');
    bookingId = res.body.booking.id;
  });

  it('performs check-in through the API Gateway and Check-in Service', async () => {
    const res = await request('/api/checkin', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        bookingId,
        flightId,
        passengers: [{ name: 'Alice Passenger', passportNumber: `P${Date.now()}` }],
      }),
    });

    expect(res.status).toBe(201);
    expect(res.body.checkin.status).toBe('checked_in');
    expect(res.body.checkin.boardingPasses.length).toBe(1);
  });

  it('registers and tracks baggage through the API Gateway and Baggage Service', async () => {
    const register = await request('/api/baggage/register', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        bookingId,
        flightId,
        items: [{ description: 'Suitcase', weightKg: 20, type: 'checked' }],
      }),
    });

    expect(register.status).toBe(201);
    baggageTag = register.body.items[0].tagNumber;

    const track = await request(`/api/baggage/track/${baggageTag}`);
    expect(track.status).toBe(200);
    expect(track.body.tagNumber).toBe(baggageTag);
  });

  it('processes payment through the API Gateway and Payment Service', async () => {
    let lastResponse;

    for (let attempt = 0; attempt < 5; attempt++) {
      lastResponse = await request('/api/payments/charge', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          bookingId: `${bookingId}-PAY-${attempt}`,
          amount: 450,
          currency: 'USD',
          paymentMethod: {
            type: 'card',
            cardNumber: '4111111111111111',
            cardHolderName: 'Alice Passenger',
            expiryMonth: '12',
            expiryYear: '2030',
            cvv: '123',
          },
        }),
      });

      if (lastResponse.status === 201) break;
    }

    expect(lastResponse.status).toBe(201);
    expect(lastResponse.body.status).toBe('succeeded');
    expect(lastResponse.body).toHaveProperty('transactionId');
  });
});

describe('Integration Test — AWS CloudWatch Services', () => {
  it('verifies CloudWatch log group and service log streams exist', async () => {
    const groups = JSON.parse(execSync(
      `aws logs describe-log-groups --log-group-name-prefix "/aerolink/microservices" --region ${AWS_REGION}`,
      { encoding: 'utf8' }
    ));

    expect(groups.logGroups?.some(g => g.logGroupName === '/aerolink/microservices')).toBe(true);

    const streams = JSON.parse(execSync(
      `aws logs describe-log-streams --log-group-name "/aerolink/microservices" --region ${AWS_REGION}`,
      { encoding: 'utf8' }
    ));

    const names = streams.logStreams?.map(s => s.logStreamName) || [];
    expect(names).toEqual(expect.arrayContaining(['api-gateway', 'auth-service', 'booking-service']));
  });

  it('verifies custom CloudWatch metrics are available', async () => {
    const metrics = JSON.parse(execSync(
      `aws cloudwatch list-metrics --namespace "AeroLink/Microservices" --region ${AWS_REGION}`,
      { encoding: 'utf8' }
    ));

    const metricNames = metrics.Metrics?.map(m => m.MetricName) || [];
    expect(metricNames).toEqual(expect.arrayContaining(['RequestCount', 'Latency']));
  });
});
