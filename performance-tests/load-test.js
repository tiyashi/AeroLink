/**
 * AeroLink Load Test
 * Simulates normal production traffic across all key endpoints.
 * 
 * Stages:
 *   0-30s:  Ramp up from 0 to 20 virtual users
 *   30-90s: Hold at 20 VUs (steady state)
 *   90-120s: Ramp down to 0
 *
 * Pass criteria:
 *   - 95th percentile response time < 500ms
 *   - Error rate < 1%
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

const BASE_URL = 'http://localhost:3000';

// Custom metrics
const errorRate    = new Rate('error_rate');
const bookingTime  = new Trend('booking_latency_ms');
const searchTime   = new Trend('flight_search_latency_ms');
const authTime     = new Trend('auth_latency_ms');
const totalErrors  = new Counter('total_errors');

export const options = {
  stages: [
    { duration: '30s', target: 20 },
    { duration: '60s', target: 20 },
    { duration: '30s', target: 0  },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    error_rate:        ['rate<0.01'],
    http_req_failed:   ['rate<0.01'],
  },
};

// Shared token — one login per VU startup
export function setup() {
  const res = http.post(`${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: 'alice@example.com', password: 'password123' }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  if (res.status !== 200) {
    console.error(`Setup login failed: ${res.status} ${res.body}`);
    return { token: null };
  }
  return { token: JSON.parse(res.body).accessToken };
}

export default function (data) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${data.token}`,
  };

  group('Auth', () => {
    const start = Date.now();
    const res = http.post(`${BASE_URL}/api/auth/login`,
      JSON.stringify({ email: 'alice@example.com', password: 'password123' }),
      { headers: { 'Content-Type': 'application/json' } }
    );
    authTime.add(Date.now() - start);
    const ok = check(res, { 'login 200': r => r.status === 200 });
    errorRate.add(!ok);
    if (!ok) totalErrors.add(1);
  });

  sleep(0.5);

  group('Flight Search', () => {
    const start = Date.now();
    const res = http.get(`${BASE_URL}/api/flights/search?origin=LHR`);
    searchTime.add(Date.now() - start);
    const ok = check(res, {
      'search 200': r => r.status === 200,
      'has flights': r => JSON.parse(r.body).count > 0,
    });
    errorRate.add(!ok);
    if (!ok) totalErrors.add(1);
  });

  sleep(0.5);

  group('Departures Board', () => {
    const res = http.get(`${BASE_URL}/api/operations/departures/LHR`);
    const ok = check(res, { 'departures 200': r => r.status === 200 });
    errorRate.add(!ok);
  });

  sleep(0.5);

  group('Baggage Track', () => {
    const res = http.get(`${BASE_URL}/api/baggage/track/AE-NONEXISTENT`, {
      responseCallback: http.expectedStatuses(200, 404),
    });
    const ok = check(res, { 'track responds': r => r.status === 200 || r.status === 404 });
    errorRate.add(!ok);
  });

  sleep(1);
}
