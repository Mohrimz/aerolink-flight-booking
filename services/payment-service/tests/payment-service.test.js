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
// PURE UNIT TESTS — PCI-DSS / card utilities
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
    expect(enc).not.toBe(secret); // it's actually encrypted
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
      bookingId: 'BK00001',
      amount: 100,
      currency: 'USD',
      cardNumber: '1234 5678 9012 3456',
      cardHolder: 'Test User',
      cardExpiry: '12/28',
      cardCvv: '123',
    });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Invalid card number');
  });
});

describe('POST /payments processing', () => {
  test('processes a successful payment with the success test card (201)', async () => {
    pool.query.mockReset();
    pool.query
      .mockResolvedValueOnce({ rows: [] }) // idempotency: none found
      .mockResolvedValueOnce({ rows: [{ nextval: '1' }] }) // number for the ID
      .mockResolvedValueOnce({
        // INSERT RETURNING
        rows: [
          {
            id: 'PAY00001',
            booking_id: 'BK00001',
            amount: 100,
            status: 'COMPLETED',
            card_last_four: '4242',
            card_brand: 'VISA',
          },
        ],
      });

    const res = await request(app).post('/payments').send({
      bookingId: 'BK00001',
      amount: 100,
      currency: 'USD',
      cardNumber: '4242 4242 4242 4242',
      cardHolder: 'Test User',
      cardExpiry: '12/28',
      cardCvv: '123',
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
      .mockResolvedValueOnce({ rows: [] }) // idempotency
      .mockResolvedValueOnce({ rows: [{ nextval: '1' }] }) // number for the ID
      .mockResolvedValueOnce({ rows: [{ id: 'PAY00001' }] }); // INSERT failed payment

    const res = await request(app).post('/payments').send({
      bookingId: 'BK00001',
      amount: 100,
      currency: 'USD',
      cardNumber: '4000 0000 0000 0002',
      cardHolder: 'Test User',
      cardExpiry: '12/28',
      cardCvv: '123',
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
      bookingId: 'BK00001',
      amount: 100,
      currency: 'USD',
      cardNumber: '4242 4242 4242 4242',
      cardHolder: 'Test User',
      cardExpiry: '12/28',
      cardCvv: '123',
      idempotencyKey: 'unique-key-12345',
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/idempotent/i);
  });

  test('returns the stored payment when an identical request was saved first (200)', async () => {
    pool.query.mockReset();
    pool.query
      .mockResolvedValueOnce({ rows: [] }) // idempotency check: nothing stored yet
      .mockResolvedValueOnce({ rows: [{ nextval: '8' }] }) // number for the ID
      .mockResolvedValueOnce({ rows: [] }) // INSERT: the other request got there first
      .mockResolvedValueOnce({ rows: [{ id: 'PAY00007', status: 'COMPLETED' }] }); // its payment

    const res = await request(app).post('/payments').send({
      bookingId: 'BK00001',
      amount: 100,
      currency: 'USD',
      cardNumber: '4242 4242 4242 4242',
      cardHolder: 'Test User',
      cardExpiry: '12/28',
      cardCvv: '123',
      idempotencyKey: 'double-click-0001',
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.payment.id).toBe('PAY00007');
  }, 10000);

  test('repeats the decline when the original payment failed (402)', async () => {
    pool.query.mockReset();
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 'PAY00002', status: 'FAILED', failure_reason: 'Card declined by issuing bank' }],
    });

    const res = await request(app).post('/payments').send({
      bookingId: 'BK00001',
      amount: 100,
      currency: 'USD',
      cardNumber: '4000 0000 0000 0002',
      cardHolder: 'Test User',
      cardExpiry: '12/28',
      cardCvv: '123',
      idempotencyKey: 'declined-key-12345',
    });

    expect(res.statusCode).toBe(402);
    expect(res.body.message).toBe('Card declined by issuing bank');
    expect(pool.query).toHaveBeenCalledTimes(1); // nothing new was written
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
describe('POST /payments/:id/refund', () => {
  // Echoes the UPDATE parameters back, the way "RETURNING *" would.
  const mockPayment = (payment) => {
    pool.query
      .mockResolvedValueOnce({ rows: payment ? [payment] : [] })
      .mockImplementationOnce((sql, [refundedAmount, status, id]) =>
        Promise.resolve({ rows: [{ id, status, refunded_amount: refundedAmount }] })
      );
  };

  test('refunds the full amount when none is given', async () => {
    mockPayment({ id: 'PAY00001', amount: '380.00', refunded_amount: '0.00', status: 'COMPLETED' });
    const res = await request(app).post('/payments/PAY00001/refund').send({});
    expect(res.statusCode).toBe(200);
    expect(res.body.payment.status).toBe('REFUNDED');
    expect(res.body.refundAmount).toBe(380);
  });

  test('marks the payment PARTIALLY_REFUNDED for a partial refund', async () => {
    mockPayment({ id: 'PAY00001', amount: '380.00', refunded_amount: '0.00', status: 'COMPLETED' });
    const res = await request(app).post('/payments/PAY00001/refund').send({ amount: 120.1 });
    expect(res.statusCode).toBe(200);
    expect(res.body.payment.status).toBe('PARTIALLY_REFUNDED');
    expect(res.body.totalRefunded).toBe(120.1);
  });

  test('refunds only the remaining balance of a partially refunded payment', async () => {
    mockPayment({ id: 'PAY00001', amount: '380.00', refunded_amount: '120.10', status: 'PARTIALLY_REFUNDED' });
    const res = await request(app).post('/payments/PAY00001/refund').send({});
    expect(res.statusCode).toBe(200);
    expect(res.body.refundAmount).toBe(259.9);
    expect(res.body.payment.status).toBe('REFUNDED');
  });

  test('rejects a refund larger than the remaining balance (400)', async () => {
    mockPayment({ id: 'PAY00001', amount: '380.00', refunded_amount: '300.00', status: 'PARTIALLY_REFUNDED' });
    const res = await request(app).post('/payments/PAY00001/refund').send({ amount: 100 });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Refund exceeds payment amount');
    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  test.each(['FAILED', 'REFUNDED'])('rejects a refund on a %s payment (400)', async (status) => {
    mockPayment({ id: 'PAY00001', amount: '380.00', refunded_amount: '0.00', status });
    const res = await request(app).post('/payments/PAY00001/refund').send({});
    expect(res.statusCode).toBe(400);
  });

  test('returns 404 for an unknown payment', async () => {
    mockPayment(null);
    const res = await request(app).post('/payments/PAY99999/refund').send({});
    expect(res.statusCode).toBe(404);
  });
});
