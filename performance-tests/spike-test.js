/**
 * AeroLink Spike Test
 * Simulates a sudden massive burst of traffic (e.g. a flash sale announcement).
 *
 * Stages:
 *   0-10s:  Normal load (5 VUs)
 *   10-12s: Instant spike to 100 VUs (2 seconds to simulate flash event)
 *   12-30s: Hold spike at 100 VUs
 *   30-32s: Drop back to 5 VUs
 *   32-50s: Recovery period
 *
 * Tests whether the system recovers gracefully after a sudden spike.
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const BASE_URL = 'http://localhost:3000';
const errorRate = new Rate('error_rate');

export const options = {
  stages: [
    { duration: '10s', target: 5   },
    { duration: '2s',  target: 100 },
    { duration: '18s', target: 100 },
    { duration: '2s',  target: 5   },
    { duration: '18s', target: 5   },
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000'],
    error_rate:        ['rate<0.10'],
  },
};

export default function () {
  // During a spike, most users are searching for flights (read-heavy)
  const res = http.get(`${BASE_URL}/api/flights/search?origin=LHR&destination=JFK`);

  const ok = check(res, {
    'status not 5xx': r => r.status < 500,
    'responded in 2s': r => r.timings.duration < 2000,
  });

  errorRate.add(!ok);
  sleep(0.2);
}
