/**
 * AeroLink Stress Test
 * Pushes the system beyond normal capacity to find breaking points.
 *
 * Stages:
 *   0-20s:  Ramp to 10 VUs  (warm up)
 *   20-40s: Ramp to 50 VUs  (normal load)
 *   40-60s: Ramp to 100 VUs (high load)
 *   60-80s: Ramp to 150 VUs (stress)
 *   80-100s: Ramp to 200 VUs (breaking point)
 *   100-120s: Ramp down to 0
 *
 * We observe at what VU count latency spikes and errors increase.
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const BASE_URL = 'http://localhost:3000';

const errorRate   = new Rate('error_rate');
const p99Latency  = new Trend('p99_latency');

export const options = {
  stages: [
    { duration: '20s', target: 10  },
    { duration: '20s', target: 50  },
    { duration: '20s', target: 100 },
    { duration: '20s', target: 150 },
    { duration: '20s', target: 200 },
    { duration: '20s', target: 0   },
  ],
  thresholds: {
    http_req_duration: ['p(99)<2000'],  // 99th percentile under 2s even under stress
    error_rate:        ['rate<0.05'],    // Less than 5% errors even under maximum stress
  },
};

export function setup() {
  const res = http.post(`${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: 'alice@example.com', password: 'password123' }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  return { token: res.status === 200 ? JSON.parse(res.body).accessToken : null };
}

export default function (data) {
  const start = Date.now();

  // Mix of lightweight (search) and heavier (authenticated) requests
  const endpoints = [
    () => http.get(`${BASE_URL}/api/flights/search?origin=LHR`),
    () => http.get(`${BASE_URL}/api/operations/departures/DXB`),
    () => http.get(`${BASE_URL}/health`),
    () => http.get(`${BASE_URL}/api/flights/FL-001`),
  ];

  const fn = endpoints[Math.floor(Math.random() * endpoints.length)];
  const res = fn();

  p99Latency.add(Date.now() - start);

  const ok = check(res, {
    'status ok': r => r.status < 500,
    'not timeout': r => r.timings.duration < 5000,
  });
  errorRate.add(!ok);

  sleep(0.1);
}
