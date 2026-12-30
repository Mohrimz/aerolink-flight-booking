// load-test.js
// AeroLink: load test
// Simulates sustained, realistic traffic against the API gateway (ALB in AWS).
// Measures latency, throughput, and error rates under normal expected load.
//
// The gateway allows 100 requests a minute per IP by default, so raise the limit
// for the run, otherwise the test only measures the rate limiter:
//
//   API_RATE_LIMIT=6000r/m docker compose up -d api-gateway
//   k6 run -e BASE_URL=http://localhost:8080 tests/load/load-test.js

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// ---- Custom metrics ----
const errorRate = new Rate('errors');
const flightListLatency = new Trend('flight_list_latency', true);

// ---- Configuration ----
const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

// ---- Load profile: ramp up, hold, ramp down ----
export const options = {
  stages: [
    { duration: '30s', target: 20 },  // ramp up to 20 virtual users
    { duration: '1m',  target: 50 },  // ramp up to 50 VUs
    { duration: '2m',  target: 50 },  // hold at 50 VUs (sustained load)
    { duration: '30s', target: 0 },   // ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'], // 95% of requests under 2s
    errors: ['rate<0.05'],             // error rate under 5%
    http_req_failed: ['rate<0.05'],    // HTTP failure rate under 5%
  },
};

export default function () {
  // Read-heavy workload (realistic: most traffic is browsing flights)
  group('Browse flights', () => {
    const res = http.get(`${BASE_URL}/api/flights`);
    flightListLatency.add(res.timings.duration);
    const ok = check(res, {
      'flights: status 200': (r) => r.status === 200,
      'flights: has body': (r) => r.body && r.body.length > 0,
    });
    errorRate.add(!ok);
  });

  sleep(1);

  // Some traffic checks individual services
  group('Check other services', () => {
    const endpoints = ['/api/bookings', '/api/payments', '/api/notifications'];
    const pick = endpoints[Math.floor(Math.random() * endpoints.length)];
    const res = http.get(`${BASE_URL}${pick}`);
    const ok = check(res, {
      'service: status 200': (r) => r.status === 200,
    });
    errorRate.add(!ok);
  });

  sleep(Math.random() * 2); // think time 0-2s between iterations
}