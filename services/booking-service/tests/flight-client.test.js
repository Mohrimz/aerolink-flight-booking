// booking-service/tests/flight-client.test.js
// Tests for the resilient Flight Service client. A small HTTP server stands in for
// the Flight Service, so the real timeout, retry and circuit breaker code runs.

const http = require('http');

let server;
let flightClient;
let hits;
let respond; // (hitNumber) => HTTP status for that request

beforeAll(async () => {
  server = http.createServer((req, res) => {
    hits += 1;
    const status = respond(hits);
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(status < 400 ? { id: 'FL001', remainingSeats: 49 } : { error: `status ${status}` }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  process.env.FLIGHT_SERVICE_URL = `http://127.0.0.1:${server.address().port}`;
});

afterAll(() => new Promise((resolve) => server.close(resolve)));

beforeEach(() => {
  hits = 0;
  respond = () => 200;
  // The breakers live at module level: load the client again so each test starts closed.
  jest.resetModules();
  flightClient = require('../src/flightClient');
});

describe('client errors are answers, not outages', () => {
  test('passes a 404 on to the caller and keeps the circuit closed', async () => {
    respond = () => 404;
    for (let i = 0; i < 5; i += 1) {
      await expect(flightClient.getFlight('FL999')).rejects.toMatchObject({ response: { status: 404 } });
    }
    expect(hits).toBe(5); // no retries, and every call still reached the service

    respond = () => 200;
    await expect(flightClient.getFlight('FL001')).resolves.toMatchObject({ id: 'FL001' });
  });

  test('passes a "no seats" 400 on to the caller and keeps the circuit closed', async () => {
    respond = () => 400;
    for (let i = 0; i < 5; i += 1) {
      await expect(flightClient.bookSeat('FL001')).rejects.toMatchObject({ response: { status: 400 } });
    }

    respond = () => 200;
    await expect(flightClient.bookSeat('FL001')).resolves.toMatchObject({ remainingSeats: 49 });
  });
});

describe('server errors', () => {
  test('retries a failing request until the service recovers', async () => {
    respond = (hit) => (hit === 1 ? 503 : 200);

    await expect(flightClient.getFlight('FL001')).resolves.toMatchObject({ id: 'FL001' });
    expect(hits).toBe(2);
  });

  test('opens the circuit when the service keeps failing, then fails fast', async () => {
    respond = () => 500;
    await expect(flightClient.getFlight('FL001')).rejects.toThrow('Flight Service (GET) unavailable');
    expect(hits).toBe(3); // the call and two retries fit into the 5s budget

    const startedAt = Date.now();
    await expect(flightClient.getFlight('FL001')).rejects.toThrow('Flight Service (GET) unavailable');

    expect(Date.now() - startedAt).toBeLessThan(200);
    expect(hits).toBe(3); // rejected without calling the service
  }, 15000);
});
