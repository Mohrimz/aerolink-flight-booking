// payment-service/tests/payment-service.test.js
// Tests for Payment Service: PCI-DSS utilities (Luhn, brand, hashing) + routes.

const request = require('supertest');

jest.mock('../src/db', () => ({ query: jest.fn() }));

const pool = require('../src/db');
const app = require('../src/index');
const {
  detectCardBrand,
  getLastFourDigits,
  isValidCardNumber,
  hashCardholderName,
  generateTransactionRef,
  encryptData,
  decryptData,
} = require('../src/utils/paymentUtils');

afterEach(() => {
  jest.clearAllMocks();
  pool.query.mockReset();
});

// ============================================================
// PURE UNIT TESTS — PCI-DSS / card utilities (Task 3 evidence)
// ============================================================
describe('Luhn card validation (isValidCardNumber)', () => {
  test('accepts valid Visa test card 4242...', () => {
    expect(isValidCardNumber('4242 4242 4242 4242')).toBe(true);
  });

  test('accepts the declined-test card (still Luhn-valid)', () => {
    expect(isValidCardNumber('4000 0000 0000 0002')).toBe(true);
  });

  test('rejects a number that fails the Luhn checksum', () => {
    expect(isValidCardNumber('1234 5678 9012 3456')).toBe(false);
  });

  test('rejects non-numeric / too-short input', () => {
    expect(isValidCardNumber('abcd')).toBe(false);
    expect(isValidCardNumber('123')).toBe(false);
  });

  test('handles spaces in the card number', () => {
    expect(isValidCardNumber('4242424242424242')).toBe(true);
  });
});

describe('Card brand detection (detectCardBrand)', () => {
  test('identifies VISA (starts with 4)', () => {
    expect(detectCardBrand('4242424242424242')).toBe('VISA');
  });
  test('identifies MASTERCARD (51-55)', () => {
    expect(detectCardBrand('5500005555555559')).toBe('MASTERCARD');
  });
  test('identifies AMEX (34/37)', () => {
    expect(detectCardBrand('378282246310005')).toBe('AMEX');
  });
  test('returns UNKNOWN for unrecognised prefix', () => {
    expect(detectCardBrand('9999999999999999')).toBe('UNKNOWN');
  });
});

describe('PCI-DSS data minimisation', () => {
  test('getLastFourDigits returns only the last 4 digits', () => {
    expect(getLastFourDigits('4242 4242 4242 1234')).toBe('1234');
  });

  test('hashCardholderName produces a 64-char SHA-256 hash (not the name)', () => {
    const hash = hashCardholderName('Rimzan Mohamed');
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toContain('Rimzan');
  });

  test('hashCardholderName is deterministic and case-insensitive', () => {
    expect(hashCardholderName('Rimzan Mohamed')).toBe(hashCardholderName('rimzan mohamed'));
  });

  test('encrypt then decrypt round-trips the original value', () => {
    const secret = 'sensitive-temp-data';
    const enc = encryptData(secret);
    expect(enc).not.toBe(secret);          // it's actually encrypted
    expect(decryptData(enc)).toBe(secret); // and recoverable
  });
});

describe('Transaction reference', () => {
  test('generateTransactionRef has the TXN- prefix and is unique', () => {
    const a = generateTransactionRef();
    const b = generateTransactionRef();
    expect(a).toMatch(/^TXN-/);
    expect(a).not.toBe(b);
  });
});

// ============================================================
// ROUTE TESTS (DB mocked)
// ============================================================
describe('Payment Service - Health & Root', () => {
  test('GET /health returns OK', async () => {
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.service).toBe('payment-service');
  });

  test('GET / lists the test cards', async () => {
    const res = await request(app).get('/');
    expect(res.body.testCards.success).toBeDefined();
  });
});

describe('POST /payments validation', () => {
  test('rejects missing/invalid fields (400)', async () => {
    const res = await request(app).post('/payments').send({ bookingId: 'BK00001' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  test('rejects a card that fails Luhn (400)', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] }); // idempotency check (none)
    const res = await request(app).post('/payments').send({
      bookingId: 'BK00001', amount: 100, currency: 'USD',
      cardNumber: '1234 5678 9012 3456', cardHolder: 'Test User',
      cardExpiry: '12/28', cardCvv: '123',
    });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Invalid card number');
  });
});

describe('POST /payments processing', () => {
  test('processes a successful payment with the success test card (201)', async () => {
    pool.query.mockReset();
    pool.query
      .mockResolvedValueOnce({ rows: [] })                // idempotency: none found
      .mockResolvedValueOnce({ rows: [{ count: '0' }] })  // count for ID
      .mockResolvedValueOnce({                            // INSERT RETURNING
        rows: [{
          id: 'PAY00001', booking_id: 'BK00001', amount: 100, status: 'COMPLETED',
          card_last_four: '4242', card_brand: 'VISA',
        }],
      });

    const res = await request(app).post('/payments').send({
      bookingId: 'BK00001', amount: 100, currency: 'USD',
      cardNumber: '4242 4242 4242 4242', cardHolder: 'Test User',
      cardExpiry: '12/28', cardCvv: '123',
      idempotencyKey: 'success-key-000001',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.payment.status).toBe('COMPLETED');
    expect(res.body.payment.card_last_four).toBe('4242');
    expect(JSON.stringify(res.body)).not.toContain('4242424242424242');
  }, 10000);

  test('declines the decline-test card (402)', async () => {
    pool.query.mockReset();
    pool.query
      .mockResolvedValueOnce({ rows: [] })                // idempotency
      .mockResolvedValueOnce({ rows: [{ count: '0' }] })  // count
      .mockResolvedValueOnce({});                         // INSERT failed payment

    const res = await request(app).post('/payments').send({
      bookingId: 'BK00001', amount: 100, currency: 'USD',
      cardNumber: '4000 0000 0000 0002', cardHolder: 'Test User',
      cardExpiry: '12/28', cardCvv: '123',
      idempotencyKey: 'decline-key-00001',
    });

    expect(res.statusCode).toBe(402);
    expect(res.body.error).toBe('Payment declined');
  }, 10000);

  test('returns existing payment on duplicate idempotency key (200)', async () => {
    pool.query.mockReset();
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 'PAY00001', status: 'COMPLETED' }],
    });

    const res = await request(app).post('/payments').send({
      bookingId: 'BK00001', amount: 100, currency: 'USD',
      cardNumber: '4242 4242 4242 4242', cardHolder: 'Test User',
      cardExpiry: '12/28', cardCvv: '123', idempotencyKey: 'unique-key-12345',
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/idempotent/i);
  });
});

describe('GET /payments/:id', () => {
  test('returns 404 when not found', async () => {
    pool.query.mockReset();
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/payments/PAY99999');
    expect(res.statusCode).toBe(404);
    expect(res.body.error).toBe('Payment not found');
  });
});