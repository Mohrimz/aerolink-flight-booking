// booking-service/src/flightClient.js
// Resilient HTTP client for the Flight Service: timeouts, retries and a circuit breaker

const axios = require('axios');
const axiosRetry = require('axios-retry').default;
const CircuitBreaker = require('opossum');

const FLIGHT_SERVICE_URL = process.env.FLIGHT_SERVICE_URL || 'http://localhost:3001';

// Create axios instance for Flight Service
const flightAxios = axios.create({
  baseURL: FLIGHT_SERVICE_URL,
  timeout: 5000,
});

// ===== RETRY POLICY =====
// Retry failed requests, waiting a little longer each time. The 5s timeout above covers
// the whole call including the waits, so a failing service gets two retries in practice.
axiosRetry(flightAxios, {
  retries: 3,
  retryDelay: (retryCount) => {
    console.log(`Retry attempt #${retryCount} for Flight Service...`);
    return retryCount * 1000; // 1s, 2s, 3s
  },
  retryCondition: (error) => {
    // Retry on network errors or 5xx server errors only (NOT on 4xx client errors)
    return axiosRetry.isNetworkOrIdempotentRequestError(error) || (error.response && error.response.status >= 500);
  },
});

// ===== CIRCUIT BREAKER =====
// Opens the circuit after 50% failures over 10 seconds, retries after 30 seconds
const circuitBreakerOptions = {
  timeout: 6000, // If function takes > 6s, fail
  errorThresholdPercentage: 50, // Open circuit at 50% failure rate
  resetTimeout: 30000, // Try again after 30 seconds
  rollingCountTimeout: 10000, // Sliding window of 10 seconds
  rollingCountBuckets: 10, // 10 buckets of 1 second each
  // A 4xx is a valid answer ("flight not found", "no seats left"), not an outage. It goes
  // back to the caller as it is and does not count towards opening the circuit.
  errorFilter: (err) => Boolean(err.response) && err.response.status < 500,
};

// Define the protected functions
async function callGetFlight(flightId) {
  const response = await flightAxios.get(`/flights/${flightId}`);
  return response.data;
}

async function callBookSeat(flightId) {
  const response = await flightAxios.post(`/flights/${flightId}/book-seat`);
  return response.data;
}

async function callReleaseSeat(flightId) {
  const response = await flightAxios.post(`/flights/${flightId}/release-seat`);
  return response.data;
}

// Wrap each in a circuit breaker
const getFlightBreaker = new CircuitBreaker(callGetFlight, circuitBreakerOptions);
const bookSeatBreaker = new CircuitBreaker(callBookSeat, circuitBreakerOptions);
const releaseSeatBreaker = new CircuitBreaker(callReleaseSeat, circuitBreakerOptions);

// Log circuit breaker state changes for monitoring
[getFlightBreaker, bookSeatBreaker, releaseSeatBreaker].forEach((breaker, idx) => {
  const names = ['getFlight', 'bookSeat', 'releaseSeat'];
  breaker.on('open', () => console.log(`Circuit OPENED for ${names[idx]} - too many failures`));
  breaker.on('halfOpen', () => console.log(`Circuit HALF-OPEN for ${names[idx]} - testing recovery`));
  breaker.on('close', () => console.log(`Circuit CLOSED for ${names[idx]} - back to normal`));
  breaker.on('reject', () => console.log(`Request REJECTED for ${names[idx]} - circuit open`));
});

// Fallback (when circuit is open or all retries failed)
function defaultFallback(serviceName) {
  return () => {
    throw new Error(`${serviceName} unavailable`);
  };
}

getFlightBreaker.fallback(defaultFallback('Flight Service (GET)'));
bookSeatBreaker.fallback(defaultFallback('Flight Service (BOOK)'));
releaseSeatBreaker.fallback(defaultFallback('Flight Service (RELEASE)'));

module.exports = {
  getFlight: (flightId) => getFlightBreaker.fire(flightId),
  bookSeat: (flightId) => bookSeatBreaker.fire(flightId),
  releaseSeat: (flightId) => releaseSeatBreaker.fire(flightId),
  // Expose breakers for stats endpoint
  getStats: () => ({
    getFlight: getFlightBreaker.stats,
    bookSeat: bookSeatBreaker.stats,
    releaseSeat: releaseSeatBreaker.stats,
  }),
};
