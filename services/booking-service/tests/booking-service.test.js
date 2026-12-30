// booking-service/tests/booking-service.test.js
// Tests for the Booking Service — the Saga orchestration is the centerpiece.
// flightClient, eventPublisher, and the DB are all mocked so the test runs
// locally and proves the orchestration logic in isolation.

const request = require('supertest');

jest.mock('../src/db', () => ({ query: jest.fn(), connect: jest.fn() }));
jest.mock('../src/flightClient', () => ({
  getFlight: jest.fn(),
  bookSeat: jest.fn(),
  releaseSeat: jest.fn(),
  getStats: jest.fn(() => ({})),
}));
jest.mock('../src/eventPublisher', () => ({ publishEvent: jest.fn() }));

const pool = require('../src/db');
const flightClient = require('../src/flightClient');
const { publishEvent } = require('../src/eventPublisher');
const app = require('../src/index');

afterEach(() => {
  jest.clearAllMocks();
  pool.query.mockReset();
  flightClient.getFlight.mockReset();
  flightClient.bookSeat.mockReset();
  flightClient.releaseSeat.mockReset();
  publishEvent.mockReset();
});

const validBooking = {
  flightId: 'FL001',
  passengerName: 'Rimzan Mohamed',
  passengerEmail: 'rimzan@example.com',
  passengerPhone: '+94771234567',
  seatNumber: '12A',
};

const sampleFlight = {
  flight_number: 'AL101',
  origin: 'CMB',
  destination: 'DXB',
  departure_time: '2026-09-01T10:00:00Z',
  price: 450,
};

// ============================================================
// SAGA HAPPY PATH
// ============================================================
describe('POST /bookings — Saga happy path', () => {
  test('completes all 3 steps: validate flight → reserve seat → create booking', async () => {
    flightClient.getFlight.mockResolvedValueOnce(sampleFlight); // Step 1
    flightClient.bookSeat.mockResolvedValueOnce({ remainingSeats: 49 }); // Step 2
    pool.query
      .mockResolvedValueOnce({ rows: [{ nextval: '1' }] }) // number for the ID
      .mockResolvedValueOnce({
        // INSERT booking
        rows: [
          {
            id: 'BK00001',
            flight_id: 'FL001',
            flight_number: 'AL101',
            passenger_name: 'Rimzan Mohamed',
            status: 'CONFIRMED',
            total_amount: 450,
          },
        ],
      });

    const res = await request(app).post('/bookings').send(validBooking);

    expect(res.statusCode).toBe(201);
    expect(res.body.message).toBe('Booking confirmed');
    expect(res.body.booking.status).toBe('CONFIRMED');

    // The Saga called the right steps in order
    expect(flightClient.getFlight).toHaveBeenCalledWith('FL001');
    expect(flightClient.bookSeat).toHaveBeenCalledWith('FL001');
    // No compensation on the happy path
    expect(flightClient.releaseSeat).not.toHaveBeenCalled();
    // Event published for the notification service
    expect(publishEvent).toHaveBeenCalledWith(
      'booking.created',
      expect.objectContaining({
        bookingId: 'BK00001',
        flightNumber: 'AL101',
      })
    );
  });
});

// ============================================================
// SAGA COMPENSATION — the key distributed-systems test
// ============================================================
describe('POST /bookings — Saga compensation (rollback)', () => {
  test('releases the reserved seat when the booking DB insert fails', async () => {
    flightClient.getFlight.mockResolvedValueOnce(sampleFlight); // Step 1 OK
    flightClient.bookSeat.mockResolvedValueOnce({ remainingSeats: 49 }); // Step 2 OK (seat reserved)
    // Step 3 fails: the database is not available, so the booking can't be created
    pool.query.mockRejectedValueOnce(new Error('DB write failed'));
    flightClient.releaseSeat.mockResolvedValueOnce({ availableSeats: 50 }); // compensation

    const res = await request(app).post('/bookings').send(validBooking);

    expect(res.statusCode).toBe(500);
    expect(res.body.error).toBe('Booking failed');
    expect(res.body.compensated).toBe(true);
    // The crucial assertion: the Saga rolled back by releasing the seat
    expect(flightClient.releaseSeat).toHaveBeenCalledWith('FL001');
  });

  test('returns 409 and releases the reservation when the seat number is already taken', async () => {
    flightClient.getFlight.mockResolvedValueOnce(sampleFlight);
    flightClient.bookSeat.mockResolvedValueOnce({ remainingSeats: 49 });
    const seatTaken = Object.assign(new Error('duplicate key value violates unique constraint'), {
      code: '23505',
      constraint: 'uq_bookings_seat',
    });
    pool.query
      .mockResolvedValueOnce({ rows: [{ nextval: '2' }] }) // number for the ID
      .mockRejectedValueOnce(seatTaken); // INSERT booking
    flightClient.releaseSeat.mockResolvedValueOnce({ availableSeats: 50 });

    const res = await request(app)
      .post('/bookings')
      .send({ ...validBooking, seatNumber: '12a' });

    expect(res.statusCode).toBe(409);
    expect(res.body.error).toBe('Seat 12A is already taken');
    expect(flightClient.releaseSeat).toHaveBeenCalledWith('FL001');
    expect(publishEvent).not.toHaveBeenCalled();
  });

  test('does NOT compensate if the seat was never reserved (flight lookup fails first)', async () => {
    const notFound = new Error('not found');
    notFound.response = { status: 404 };
    flightClient.getFlight.mockRejectedValueOnce(notFound);

    const res = await request(app).post('/bookings').send(validBooking);

    expect(res.statusCode).toBe(404);
    expect(res.body.error).toBe('Flight not found');
    // Seat was never reserved, so no compensation should fire
    expect(flightClient.bookSeat).not.toHaveBeenCalled();
    expect(flightClient.releaseSeat).not.toHaveBeenCalled();
  });
});

// ============================================================
// SAGA FAILURE PATHS
// ============================================================
describe('POST /bookings — failure handling', () => {
  test('returns 400 when no seats available (Step 2 rejects with 400)', async () => {
    flightClient.getFlight.mockResolvedValueOnce(sampleFlight);
    const noSeats = new Error('no seats');
    noSeats.response = { status: 400 };
    flightClient.bookSeat.mockRejectedValueOnce(noSeats);

    const res = await request(app).post('/bookings').send(validBooking);

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('No seats available on this flight');
    expect(flightClient.releaseSeat).not.toHaveBeenCalled();
  });

  test('returns 503 when Flight Service is unreachable', async () => {
    flightClient.getFlight.mockRejectedValueOnce(new Error('ECONNREFUSED')); // no .response

    const res = await request(app).post('/bookings').send(validBooking);

    expect(res.statusCode).toBe(503);
    expect(res.body.error).toBe('Flight Service unavailable');
  });

  test('rejects invalid input (400) before the Saga starts', async () => {
    const res = await request(app).post('/bookings').send({ flightId: 'WRONG', passengerName: 'X' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Validation failed');
    // Saga never started
    expect(flightClient.getFlight).not.toHaveBeenCalled();
  });
});

// ============================================================
// CANCELLATION (compensation via DELETE)
// ============================================================
describe('DELETE /bookings/:id — cancellation + seat release', () => {
  test('cancels a booking, releases the seat, and publishes an event', async () => {
    pool.query
      .mockResolvedValueOnce({
        rows: [
          { id: 'BK00001', status: 'CONFIRMED', flight_id: 'FL001', passenger_name: 'R', passenger_email: 'r@e.com' },
        ],
      }) // find
      .mockResolvedValueOnce({}); // UPDATE cancelled
    flightClient.releaseSeat.mockResolvedValueOnce({ availableSeats: 50 });

    const res = await request(app).delete('/bookings/BK00001');

    expect(res.statusCode).toBe(200);
    expect(res.body.seatReleased).toBe(true);
    expect(flightClient.releaseSeat).toHaveBeenCalledWith('FL001');
    expect(publishEvent).toHaveBeenCalledWith(
      'booking.cancelled',
      expect.objectContaining({
        bookingId: 'BK00001',
      })
    );
  });

  test('still cancels but reports seatReleased: false when the seat cannot be released', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 'BK00001', status: 'CONFIRMED', flight_id: 'FL001' }] }) // find
      .mockResolvedValueOnce({}); // UPDATE cancelled
    flightClient.releaseSeat.mockRejectedValueOnce(new Error('Flight Service unavailable'));

    const res = await request(app).delete('/bookings/BK00001');

    expect(res.statusCode).toBe(200);
    expect(res.body.seatReleased).toBe(false);
  });

  test('returns 404 when cancelling a non-existent booking', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).delete('/bookings/BK99999');
    expect(res.statusCode).toBe(404);
  });

  test('returns 400 when the booking is already cancelled', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 'BK00001', status: 'CANCELLED' }] });
    const res = await request(app).delete('/bookings/BK00001');
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Booking already cancelled');
  });
});

// ============================================================
// READ ENDPOINTS
// ============================================================
describe('GET /bookings endpoints', () => {
  test('GET /bookings returns a list with count', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 'BK00001' }, { id: 'BK00002' }] });
    const res = await request(app).get('/bookings');
    expect(res.statusCode).toBe(200);
    expect(res.body.count).toBe(2);
  });

  test('GET /bookings/:id returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/bookings/BK99999');
    expect(res.statusCode).toBe(404);
  });
});
