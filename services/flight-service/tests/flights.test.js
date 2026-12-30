// flight-service/tests/flights.test.js
// Unit + route tests for the Flight Service.
// The database (../src/db) is mocked so tests run without a real PostgreSQL.

const request = require('supertest');

// ---- Mock the database pool BEFORE importing the app ----
jest.mock('../src/db', () => ({
  query: jest.fn(),
  connect: jest.fn(),
}));

const pool = require('../src/db');
const app = require('../src/index');

// Helper to reset mocks between tests
afterEach(() => {
  jest.clearAllMocks();
});

describe('Flight Service - Health & Root', () => {
  test('GET /health returns OK status', async () => {
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('OK');
    expect(res.body.service).toBe('flight-service');
  });

  test('GET / returns service info', async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toBe(200);
    expect(res.body.service).toBe('AeroLink Flight Service');
  });

  test('GET /unknown-route returns 404', async () => {
    const res = await request(app).get('/this-does-not-exist');
    expect(res.statusCode).toBe(404);
    expect(res.body.error).toBe('Route not found');
  });
});

describe('Flight Service - GET /flights', () => {
  test('returns a list of flights with count', async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        { id: 'FL001', flight_number: 'AL101', origin: 'LHR', destination: 'CMB', available_seats: 50 },
        { id: 'FL002', flight_number: 'AL102', origin: 'CMB', destination: 'DXB', available_seats: 30 },
      ],
    });

    const res = await request(app).get('/flights');
    expect(res.statusCode).toBe(200);
    expect(res.body.count).toBe(2);
    expect(Array.isArray(res.body.flights)).toBe(true);
    expect(res.body.flights[0].id).toBe('FL001');
  });

  test('returns 500 with error message on database failure', async () => {
    pool.query.mockRejectedValueOnce(new Error('connection refused'));

    const res = await request(app).get('/flights');
    expect(res.statusCode).toBe(500);
    expect(res.body.error).toBe('Database error');
  });
});

describe('Flight Service - GET /flights/:id', () => {
  test('returns a single flight when found', async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 'FL001', flight_number: 'AL101', origin: 'LHR' }],
    });

    const res = await request(app).get('/flights/FL001');
    expect(res.statusCode).toBe(200);
    expect(res.body.id).toBe('FL001');
  });

  test('returns 404 when flight not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app).get('/flights/FL999');
    expect(res.statusCode).toBe(404);
    expect(res.body.error).toBe('Flight not found');
  });
});

describe('Flight Service - GET /flights/:id/seats', () => {
  test('returns seat availability with occupancy rate', async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 'FL001', flight_number: 'AL101', total_seats: 100, available_seats: 75 }],
    });

    const res = await request(app).get('/flights/FL001/seats');
    expect(res.statusCode).toBe(200);
    expect(res.body.totalSeats).toBe(100);
    expect(res.body.availableSeats).toBe(75);
    expect(res.body.occupiedSeats).toBe(25);
    expect(res.body.occupancyRate).toBe('25.0%');
  });

  test('returns 404 when flight not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app).get('/flights/FL999/seats');
    expect(res.statusCode).toBe(404);
  });
});

describe('Flight Service - POST /flights/:id/book-seat (Saga step)', () => {
  test('reserves a seat and returns remaining count', async () => {
    // Mock the transactional client returned by pool.connect()
    const mockClient = {
      query: jest.fn()
        .mockResolvedValueOnce({})                                            // BEGIN
        .mockResolvedValueOnce({ rows: [{ available_seats: 10, flight_number: 'AL101' }] }) // SELECT FOR UPDATE
        .mockResolvedValueOnce({ rows: [{ available_seats: 9, flight_number: 'AL101' }] })  // UPDATE
        .mockResolvedValueOnce({}),                                           // COMMIT
      release: jest.fn(),
    };
    pool.connect.mockResolvedValueOnce(mockClient);

    const res = await request(app).post('/flights/FL001/book-seat');
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe('Seat reserved successfully');
    expect(res.body.remainingSeats).toBe(9);
    expect(mockClient.release).toHaveBeenCalled();
  });

  test('returns 400 when no seats available', async () => {
    const mockClient = {
      query: jest.fn()
        .mockResolvedValueOnce({})                                            // BEGIN
        .mockResolvedValueOnce({ rows: [{ available_seats: 0, flight_number: 'AL101' }] }) // SELECT (full)
        .mockResolvedValueOnce({}),                                           // ROLLBACK
      release: jest.fn(),
    };
    pool.connect.mockResolvedValueOnce(mockClient);

    const res = await request(app).post('/flights/FL001/book-seat');
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('No seats available');
  });

  test('returns 404 when flight not found', async () => {
    const mockClient = {
      query: jest.fn()
        .mockResolvedValueOnce({})                  // BEGIN
        .mockResolvedValueOnce({ rows: [] })        // SELECT (none)
        .mockResolvedValueOnce({}),                 // ROLLBACK
      release: jest.fn(),
    };
    pool.connect.mockResolvedValueOnce(mockClient);

    const res = await request(app).post('/flights/FL999/book-seat');
    expect(res.statusCode).toBe(404);
  });
});

describe('Flight Service - POST /flights (Admin) validation', () => {
  test('returns 400 when required fields are missing', async () => {
    const res = await request(app).post('/flights').send({ flightNumber: 'AL999' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Missing required fields');
  });

  test('returns 409 when flight number already exists', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 'FL001' }] }); // duplicate check finds one

    const res = await request(app).post('/flights').send({
      flightNumber: 'AL101', origin: 'CMB', destination: 'DXB',
      departureTime: '2026-09-01T10:00:00Z', arrivalTime: '2026-09-01T14:00:00Z',
      totalSeats: 180, price: 450,
    });
    expect(res.statusCode).toBe(409);
  });
});