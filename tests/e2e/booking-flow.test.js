/**
 * End-to-end test: booking saga through the API gateway.
 *
 * Exercises the running stack (docker compose up) exactly as the frontend does:
 * flight search -> booking (seat reservation saga) -> payment (idempotent) ->
 * check-in -> baggage tracking -> refund -> cancellation (seat compensation) ->
 * asynchronous notifications via RabbitMQ -> role-based access control ->
 * gateway rate limiting.
 *
 * Run:  cd tests/e2e && npm test    (API_BASE defaults to http://localhost:8080/api)
 */

const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');

const API_BASE = process.env.API_BASE || 'http://localhost:8080/api';
const RUN_ID = Date.now();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function api(path, { method = 'GET', body, token } = {}) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    // Respect the gateway's rate limiter instead of failing the run.
    if (res.status === 429) {
      await sleep(2000);
      continue;
    }
    const text = await res.text();
    return { status: res.status, data: text ? JSON.parse(text) : null };
  }
  throw new Error(`Rate limited repeatedly on ${method} ${path}`);
}

async function waitFor(check, { timeoutMs = 10000, intervalMs = 1000 } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const result = await check();
    if (result) return result;
    await sleep(intervalMs);
  }
  return null;
}

const passenger = {
  passengerName: 'Integration Tester',
  passengerEmail: `e2e.${RUN_ID}@example.com`,
  passengerPhone: '+94770000000',
  seatNumber: '14C',
};

const card = (number) => ({
  cardNumber: number,
  cardHolder: passenger.passengerName,
  cardExpiry: '12/30',
  cardCvv: '123',
});

describe('AeroLink booking flow (via API gateway)', () => {
  let flight;
  let booking;
  let payment;

  before(async () => {
    const health = await fetch(API_BASE.replace(/\/api$/, '/health'));
    assert.equal(health.status, 200, 'API gateway is not reachable - is the stack running?');
  });

  it('lists flights from the flight service', async () => {
    const { status, data } = await api('/flights');
    assert.equal(status, 200);
    assert.ok(data.count > 0, 'expected seeded flights');
    flight = data.flights.find((f) => f.available_seats > 1);
    assert.ok(flight, 'expected a flight with free seats');
  });

  it('creates a booking and reserves a seat (saga)', async () => {
    const { status, data } = await api('/bookings', {
      method: 'POST',
      body: { flightId: flight.id, ...passenger },
    });
    assert.equal(status, 201);
    booking = data.booking;
    assert.equal(booking.status, 'CONFIRMED');
    assert.equal(Number(booking.total_amount), Number(flight.price));

    const after = await api(`/flights/${flight.id}`);
    const updated = after.data.flight || after.data;
    assert.equal(updated.available_seats, flight.available_seats - 1);
  });

  it('rejects invalid booking input', async () => {
    const { status } = await api('/bookings', {
      method: 'POST',
      body: { flightId: 'NOT-A-FLIGHT', passengerName: 'x', passengerEmail: 'nope' },
    });
    assert.equal(status, 400);
  });

  it('processes a card payment and stores only the last four digits', async () => {
    const idempotencyKey = `e2e-pay-${RUN_ID}`;
    const body = {
      bookingId: booking.id,
      amount: Number(booking.total_amount),
      currency: 'USD',
      idempotencyKey,
      ...card('4242 4242 4242 4242'),
    };
    const first = await api('/payments', { method: 'POST', body });
    assert.equal(first.status, 201);
    payment = first.data.payment;
    assert.equal(payment.status, 'COMPLETED');
    assert.equal(payment.card_last_four, '4242');
    assert.equal(payment.card_brand, 'VISA');
    assert.ok(!JSON.stringify(payment).includes('4242424242424242'), 'full card number must never be returned');

    const replay = await api('/payments', { method: 'POST', body });
    assert.equal(replay.status, 200, 'replaying the same idempotency key must not charge twice');
    assert.equal(replay.data.payment.id, payment.id);
  });

  it('declines the issuer-declined test card with 402', async () => {
    const { status, data } = await api('/payments', {
      method: 'POST',
      body: { bookingId: booking.id, amount: 10, currency: 'USD', ...card('4000 0000 0000 0002') },
    });
    assert.equal(status, 402);
    assert.equal(data.code, 'CARD_DECLINED');
  });

  it('checks the passenger in', async () => {
    const { status, data } = await api(`/bookings/${booking.id}/check-in`, { method: 'PUT' });
    assert.equal(status, 200);
    assert.equal(data.booking.status, 'CHECKED_IN');
  });

  it('registers and tracks baggage', async () => {
    const created = await api(`/bookings/${booking.id}/baggage`, {
      method: 'POST',
      body: { weightKg: 23, baggageType: 'CHECKED', currentLocation: 'Check-in Counter 2' },
    });
    assert.equal(created.status, 201);
    const tagId = created.data.baggage.tag_id;
    assert.match(tagId, /^BAG-/);

    const moved = await api(`/baggage/${tagId}/status`, {
      method: 'PUT',
      body: { status: 'LOADED', currentLocation: 'Aircraft Hold' },
    });
    assert.equal(moved.status, 200);
    assert.equal(moved.data.baggage.status, 'LOADED');
  });

  it('issues a partial refund', async () => {
    const { status, data } = await api(`/payments/${payment.id}/refund`, {
      method: 'POST',
      body: { amount: 25, reason: 'Schedule change' },
    });
    assert.equal(status, 200);
    assert.equal(data.payment.status, 'PARTIALLY_REFUNDED');
    assert.equal(Number(data.payment.refunded_amount), 25);
  });

  it('cancels a booking and releases the seat (compensation)', async () => {
    const second = await api('/bookings', {
      method: 'POST',
      body: { flightId: flight.id, ...passenger, seatNumber: '14D' },
    });
    assert.equal(second.status, 201);
    const before = (await api(`/flights/${flight.id}`)).data;

    const cancelled = await api(`/bookings/${second.data.booking.id}`, { method: 'DELETE' });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.data.seatReleased, true);

    const after = (await api(`/flights/${flight.id}`)).data;
    assert.equal((after.flight || after).available_seats, (before.flight || before).available_seats + 1);
  });

  it('delivers booking notifications asynchronously via RabbitMQ', async () => {
    const notifications = await waitFor(async () => {
      const { data } = await api(`/notifications?bookingId=${booking.id}`);
      const types = (data?.notifications || []).map((n) => n.event_type);
      return types.includes('booking.created') && types.includes('baggage.checkedin') ? types : null;
    });
    assert.ok(notifications, 'expected booking.created and baggage.checkedin notifications');
  });

  it('enforces role-based access on admin endpoints', async () => {
    const email = `customer.${RUN_ID}@example.com`;
    const password = 'SecurePass123';
    const registered = await api('/auth/register', {
      method: 'POST',
      body: { email, password, firstName: 'Test', lastName: 'Customer' },
    });
    assert.equal(registered.status, 201);

    const login = await api('/auth/login', { method: 'POST', body: { email, password } });
    assert.equal(login.status, 200);
    const customerToken = login.data.accessToken;

    const anonymous = await api('/users');
    assert.equal(anonymous.status, 401);

    const denied = await api('/users', { token: customerToken });
    assert.equal(denied.status, 403);

    const me = await api('/auth/me', { token: customerToken });
    assert.equal(me.status, 200);
    assert.equal(me.data.role, 'CUSTOMER');
  });

  it('throttles repeated sign-in attempts with 429', async () => {
    const attempts = [];
    for (let i = 0; i < 6; i += 1) {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: `nobody.${RUN_ID}@example.com`, password: 'WrongPass123' }),
      });
      attempts.push({ status: res.status, data: await res.json() });
    }
    const throttled = attempts.filter((a) => a.status === 429);
    assert.ok(throttled.length > 0, `expected a 429, got ${attempts.map((a) => a.status).join(', ')}`);
    assert.equal(throttled[0].data.error, 'Too many requests');
    assert.ok(attempts.every((a) => a.status === 401 || a.status === 429));
  });
});
