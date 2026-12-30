// notification-service/tests/notification-service.test.js
// Tests for the Notification Service: REST routes + event-consumer health.

const request = require('supertest');

// Mock the DB and the RabbitMQ consumers before importing the app
jest.mock('../src/db', () => ({ query: jest.fn() }));
jest.mock('../src/consumers/eventConsumers', () => ({
  startConsumers: jest.fn().mockResolvedValue(undefined),
  isHealthy: jest.fn().mockReturnValue(true),
}));

const pool = require('../src/db');
const { isHealthy } = require('../src/consumers/eventConsumers');
const app = require('../src/index');

afterEach(() => jest.clearAllMocks());

describe('Notification Service - Health & Root', () => {
  test('GET /health reports OK when RabbitMQ healthy', async () => {
    isHealthy.mockReturnValue(true);
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('OK');
    expect(res.body.rabbitmq).toBe('connected');
  });

  test('GET /health reports DEGRADED when RabbitMQ down', async () => {
    isHealthy.mockReturnValue(false);
    const res = await request(app).get('/health');
    expect(res.body.status).toBe('DEGRADED');
    expect(res.body.rabbitmq).toBe('disconnected');
  });

  test('GET / lists subscribed events', async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toBe(200);
    expect(res.body.subscribedEvents).toContain('booking.created');
  });
});

describe('Notification Service - GET /notifications', () => {
  test('returns a list with count', async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        { id: 'NOT00001', event_type: 'booking.created', recipient_email: 'a@a.com' },
        { id: 'NOT00002', event_type: 'payment.successful', recipient_email: 'b@b.com' },
      ],
    });
    const res = await request(app).get('/notifications');
    expect(res.statusCode).toBe(200);
    expect(res.body.count).toBe(2);
    expect(Array.isArray(res.body.notifications)).toBe(true);
  });

  test('passes email filter through to the query', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/notifications?email=test@aerolink.com');
    // The query should have been called with the email as a param
    const callArgs = pool.query.mock.calls[0];
    expect(callArgs[1]).toContain('test@aerolink.com');
  });

  test('returns 500 on database error', async () => {
    pool.query.mockRejectedValueOnce(new Error('db down'));
    const res = await request(app).get('/notifications');
    expect(res.statusCode).toBe(500);
    expect(res.body.error).toBe('Database error');
  });
});

describe('Notification Service - GET /notifications/:id', () => {
  test('returns a notification when found', async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 'NOT00001', event_type: 'booking.created' }],
    });
    const res = await request(app).get('/notifications/NOT00001');
    expect(res.statusCode).toBe(200);
    expect(res.body.id).toBe('NOT00001');
  });

  test('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/notifications/NOT99999');
    expect(res.statusCode).toBe(404);
    expect(res.body.error).toBe('Notification not found');
  });
});

describe('Notification Service - sendEmail (event handler logic)', () => {
  test('stores a notification record in the database', async () => {
    // First call: COUNT for ID; second call: INSERT
    pool.query
      .mockResolvedValueOnce({ rows: [{ count: '4' }] })
      .mockResolvedValueOnce({});

    const { sendEmail } = require('../src/services/notificationService');
    const result = await sendEmail({
      to: 'passenger@aerolink.com',
      subject: 'Booking Confirmed',
      body: 'Your booking is confirmed.',
      eventType: 'booking.created',
      relatedBookingId: 'BK001',
    });

    expect(result.success).toBe(true);
    expect(result.notificationId).toBe('NOT00005');
    // Confirm an INSERT into notifications happened
    const insertCall = pool.query.mock.calls[1][0];
    expect(insertCall).toMatch(/INSERT INTO notifications/);
  });
});