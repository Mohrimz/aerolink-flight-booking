#!/usr/bin/env node
/**
 * Populates a running AeroLink stack with realistic demo activity by calling the
 * public API through the gateway: bookings, payments (including a declined card),
 * check-ins, baggage tracking, a cancellation and a partial refund.
 *
 * Run (after `docker compose up`):  node scripts/seed-demo-data.js
 * Target:                           API_BASE (default http://localhost:8080/api)
 */

const API_BASE = process.env.API_BASE || 'http://localhost:8080/api';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function api(path, method = 'GET', body) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 429) {
      await sleep(2000);
      continue;
    }
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  }
  throw new Error(`Rate limited on ${method} ${path}`);
}

const CARD_OK = '4242 4242 4242 4242';
const CARD_DECLINED = '4000 0000 0000 0002';

async function book({ flightId, name, email, phone, seat }) {
  const { status, data } = await api('/bookings', 'POST', {
    flightId,
    passengerName: name,
    passengerEmail: email,
    passengerPhone: phone,
    seatNumber: seat,
  });
  if (status !== 201) throw new Error(`Booking failed (${status}): ${JSON.stringify(data)}`);
  return data.booking;
}

async function pay(booking, cardNumber = CARD_OK) {
  const { status, data } = await api('/payments', 'POST', {
    bookingId: booking.id,
    amount: Number(booking.total_amount),
    currency: 'USD',
    cardNumber,
    cardHolder: booking.passenger_name,
    cardExpiry: '09/29',
    cardCvv: '123',
  });
  return { status, payment: data?.payment };
}

async function main() {
  const amara = { name: 'Amara Perera', email: 'amara.perera@example.com', phone: '+94771234567' };

  const existing = await api(`/bookings?email=${amara.email}`);
  if (existing.data.count > 0) {
    console.log('The demo data is already there. For a clean start: docker compose down -v');
    return;
  }

  // Amara: checked-in trip with tracked baggage
  const dubai = await book({ flightId: 'FL002', ...amara, seat: '12C' });
  await pay(dubai);
  await api(`/bookings/${dubai.id}/check-in`, 'PUT');
  const bag = await api(`/bookings/${dubai.id}/baggage`, 'POST', {
    weightKg: 23.5,
    baggageType: 'CHECKED',
    currentLocation: 'CMB Check-in Counter 4',
  });
  await api(`/bookings/${dubai.id}/baggage`, 'POST', {
    weightKg: 7,
    baggageType: 'CARRY_ON',
    currentLocation: 'CMB Check-in Counter 4',
  });
  await api(`/baggage/${bag.data.baggage.tag_id}/status`, 'PUT', {
    status: 'SECURITY_SCAN',
    currentLocation: 'CMB Baggage Screening',
  });
  await api(`/baggage/${bag.data.baggage.tag_id}/status`, 'PUT', {
    status: 'LOADED',
    currentLocation: 'Aircraft Hold - AL202',
  });

  // Amara: upcoming paid trips, one cancellation
  await pay(await book({ flightId: 'FL006', ...amara, seat: '4A' }));
  await pay(await book({ flightId: 'FL008', ...amara, seat: '21F' }));
  const cancelled = await book({ flightId: 'FL004', ...amara, seat: '7B' });
  await api(`/bookings/${cancelled.id}`, 'DELETE');

  // Other passengers
  const others = [
    { flightId: 'FL001', name: 'Kasun Silva', email: 'kasun.silva@example.com', phone: '+94712345678', seat: '31A' },
    { flightId: 'FL005', name: 'Nadia Rahman', email: 'nadia.rahman@example.com', phone: '+447700900123', seat: '18D' },
    { flightId: 'FL003', name: 'Lucas Martin', email: 'lucas.martin@example.com', phone: '+33612345678', seat: '9C' },
    { flightId: 'FL009', name: 'Priya Nair', email: 'priya.nair@example.com', phone: '+919812345678', seat: '40E' },
    { flightId: 'FL007', name: 'Tom Becker', email: 'tom.becker@example.com', phone: '+4915112345678', seat: '22A' },
    { flightId: 'FL010', name: 'Sofia Rossi', email: 'sofia.rossi@example.com', phone: '+393471234567', seat: '11B' },
    { flightId: 'FL002', name: 'Ethan Clarke', email: 'ethan.clarke@example.com', phone: '+61412345678', seat: '15D' },
    { flightId: 'FL006', name: 'Mei Tanaka', email: 'mei.tanaka@example.com', phone: '+819012345678', seat: '2C' },
  ];
  const created = {};
  for (const passenger of others) {
    created[passenger.name] = await book(passenger);
  }

  for (const [name, booking] of Object.entries(created)) {
    if (name === 'Priya Nair') {
      await pay(booking, CARD_DECLINED); // first attempt declined by the issuer
    }
    await pay(booking);
  }

  await api(`/bookings/${created['Tom Becker'].id}/check-in`, 'PUT');
  await api(`/bookings/${created['Sofia Rossi'].id}/check-in`, 'PUT');
  await api(`/bookings/${created['Sofia Rossi'].id}/baggage`, 'POST', {
    weightKg: 31,
    baggageType: 'OVERSIZED',
    currentLocation: 'CMB Oversize Desk',
  });

  const nadiaPayments = await api(`/payments?bookingId=${created['Nadia Rahman'].id}`);
  const nadiaPayment = nadiaPayments.data.payments.find((p) => p.status === 'COMPLETED');
  await api(`/payments/${nadiaPayment.id}/refund`, 'POST', { amount: 120, reason: 'Fare adjustment' });

  // An unpaid booking, left at the payment step
  const pending = await book({ flightId: 'FL007', ...amara, seat: '3B' });

  console.log('Demo data created.');
  console.log(`  Checked-in booking with baggage: ${dubai.id}`);
  console.log(`  Booking awaiting payment:        ${pending.id}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
