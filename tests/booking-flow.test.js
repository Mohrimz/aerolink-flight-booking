/**
 * Integration Test: Booking Flow Saga
 * Tests the complete flow: Flight Search → Booking → Payment
 */

const API_BASE = 'http://localhost:8080/api';

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const text = await response.text();
  let data;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    const error = new Error(data?.error || data?.message || `Request failed with status ${response.status}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return { status: response.status, data };
}

async function testBookingFlow() {
  try {
    console.log('🧪 Starting booking flow integration test...\n');

    // Step 1: Get all flights
    console.log('Step 1: Fetching available flights...');
    const flightsRes = await request(`${API_BASE}/flights`);
    const flights = flightsRes.data?.flights || flightsRes.data || [];
    console.log(`✓ Found ${flights.length} flights\n`);

    if (flights.length === 0) {
      console.error('✗ No flights available');
      return;
    }

    const flight = flights[0];
    console.log(`Selected flight: ${flight.origin} → ${flight.destination}\n`);

    // Step 2: Create booking
    console.log('Step 2: Creating booking...');
    const bookingRes = await request(`${API_BASE}/bookings`, {
      method: 'POST',
      body: JSON.stringify({
        flightId: flight.id,
        passengerName: 'Integration Test',
        passengerEmail: 'integration@test.com',
        seatNumber: '12A'
      }),
    });
    const booking = bookingRes.data.booking || bookingRes.data;
    console.log(`✓ Booking created: ${booking.id}\n`);

    // Step 3: Process payment
    console.log('Step 3: Processing payment...');
    const paymentRes = await request(`${API_BASE}/payments`, {
      method: 'POST',
      body: JSON.stringify({
        bookingId: booking.id,
        amount: 299.99,
        currency: 'USD'
        ,paymentMethod: 'CARD',
        cardNumber: '4242 4242 4242 4242',
        cardHolder: 'Integration Test',
        cardExpiry: '12/28',
        cardCvv: '123',
        idempotencyKey: `integration-${Date.now()}`
      }),
    });
    const payment = paymentRes.data.payment || paymentRes.data;
    console.log(`✓ Payment processed: ${payment.id}\n`);

    console.log('✅ Booking flow test completed successfully!');
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testBookingFlow();
