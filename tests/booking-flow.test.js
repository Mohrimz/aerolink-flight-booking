/**
 * Integration Test: Booking Flow Saga
 * Tests the complete flow: Flight Search → Booking → Payment
 */

const axios = require('axios');

const API_BASE = 'http://localhost:8080/api';

async function testBookingFlow() {
  try {
    console.log('🧪 Starting booking flow integration test...\n');

    // Step 1: Get all flights
    console.log('Step 1: Fetching available flights...');
    const flightsRes = await axios.get(`${API_BASE}/flights`);
    console.log(`✓ Found ${flightsRes.data.length} flights\n`);

    if (flightsRes.data.length === 0) {
      console.error('✗ No flights available');
      return;
    }

    const flight = flightsRes.data[0];
    console.log(`Selected flight: ${flight.origin} → ${flight.destination}\n`);

    // Step 2: Create booking
    console.log('Step 2: Creating booking...');
    const bookingRes = await axios.post(`${API_BASE}/bookings`, {
      flightId: flight.id,
      userId: 'user-123',
      seatNumber: '12A'
    });
    console.log(`✓ Booking created: ${bookingRes.data.id}\n`);

    const booking = bookingRes.data;

    // Step 3: Process payment
    console.log('Step 3: Processing payment...');
    const paymentRes = await axios.post(`${API_BASE}/payments`, {
      bookingId: booking.id,
      amount: 299.99,
      currency: 'USD'
    });
    console.log(`✓ Payment processed: ${paymentRes.data.id}\n`);

    console.log('✅ Booking flow test completed successfully!');
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testBookingFlow();
