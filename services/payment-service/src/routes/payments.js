// payment-service/src/routes/payments.js
// Payment processing and refund endpoints

const express = require('express');
const router = express.Router();
const pool = require('../db');
const { validatePayment, validateRefund } = require('../validators');
const {
  detectCardBrand,
  getLastFourDigits,
  isValidCardNumber,
  hashCardholderName,
  processPaymentWithGateway,
} = require('../utils/paymentUtils');

async function findByIdempotencyKey(key) {
  const result = await pool.query('SELECT * FROM payments WHERE idempotency_key = $1', [key]);
  return result.rows[0];
}

// A repeated request has to report the same outcome as the original one.
function sendStoredResult(res, payment) {
  console.log(`Idempotent request: returning existing payment ${payment.id}`);

  if (payment.status === 'FAILED') {
    return res.status(402).json({ error: 'Payment declined', message: payment.failure_reason });
  }
  return res.status(200).json({ message: 'Payment already processed (idempotent)', payment });
}

/**
 * @swagger
 * /payments:
 *   post:
 *     summary: Process a card payment
 *     description: |
 *       Processes a payment for a booking. The card number is:
 *       1. Validated using Luhn algorithm
 *       2. Brand detected (Visa, MC, etc.)
 *       3. Sent to the payment gateway (mocked)
 *       4. Never stored in full: only the last 4 digits are kept
 *
 *       Test cards:
 *       - 4242 4242 4242 4242 → always succeeds
 *       - 4000 0000 0000 0002 → always declined
 *     tags: [Payments]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [bookingId, amount, cardNumber, cardHolder, cardExpiry, cardCvv]
 *             properties:
 *               bookingId: { type: string, example: BK00001 }
 *               amount: { type: number, example: 850 }
 *               currency: { type: string, example: USD }
 *               cardNumber: { type: string, example: "4242 4242 4242 4242" }
 *               cardHolder: { type: string, example: "Rimzan Mohamed" }
 *               cardExpiry: { type: string, example: "12/28" }
 *               cardCvv: { type: string, example: "123" }
 *               idempotencyKey: { type: string, example: "unique-key-12345" }
 *     responses:
 *       200: { description: Repeated idempotency key, the original payment is returned }
 *       201: { description: Payment successful }
 *       400: { description: Invalid card / validation failed }
 *       402: { description: Payment declined }
 */
router.post('/', validatePayment, async (req, res) => {
  const { bookingId, amount, currency, cardNumber, cardHolder, idempotencyKey } = req.body;

  try {
    // ===== IDEMPOTENCY CHECK =====
    if (idempotencyKey) {
      const existing = await findByIdempotencyKey(idempotencyKey);
      if (existing) return sendStoredResult(res, existing);
    }

    // ===== STEP 1: Validate card number (Luhn algorithm) =====
    if (!isValidCardNumber(cardNumber)) {
      console.log(`Invalid card number (Luhn failed)`);
      return res.status(400).json({ error: 'Invalid card number' });
    }

    // ===== STEP 2: Keep only what may be stored (last 4 digits and brand) =====
    const lastFour = getLastFourDigits(cardNumber);
    const cardBrand = detectCardBrand(cardNumber);
    const cardholderHash = hashCardholderName(cardHolder);

    console.log(`Processing payment: $${amount} ${currency} on ${cardBrand} ****${lastFour}`);

    // ===== STEP 3: Generate payment ID =====
    const idResult = await pool.query("SELECT nextval('payment_id_seq')");
    const paymentId = `PAY${String(idResult.rows[0].nextval).padStart(5, '0')}`;

    // ===== STEP 4: Send to payment gateway (mocked) =====
    const gatewayResult = await processPaymentWithGateway(cardNumber, amount);

    // ===== STEP 5: Save result (never the full card number) =====
    // Two requests with the same key can arrive together and both get past the check above.
    // Only one of them is stored; the other finds no inserted row and reports that result.
    if (gatewayResult.success) {
      const result = await pool.query(
        `INSERT INTO payments 
         (id, booking_id, amount, currency, status, payment_method, card_last_four, card_brand, 
          card_holder_hash, transaction_reference, idempotency_key, processed_at)
         VALUES ($1, $2, $3, $4, 'COMPLETED', 'CARD', $5, $6, $7, $8, $9, NOW())
         ON CONFLICT (idempotency_key) DO NOTHING
         RETURNING *`,
        [
          paymentId,
          bookingId,
          amount,
          currency,
          lastFour,
          cardBrand,
          cardholderHash,
          gatewayResult.transactionRef,
          idempotencyKey || null,
        ]
      );

      if (result.rows.length === 0) return sendStoredResult(res, await findByIdempotencyKey(idempotencyKey));

      console.log(`Payment ${paymentId} COMPLETED. Ref: ${gatewayResult.transactionRef}`);

      return res.status(201).json({
        message: 'Payment processed successfully',
        payment: result.rows[0],
      });
    } else {
      // Payment declined
      const result = await pool.query(
        `INSERT INTO payments 
         (id, booking_id, amount, currency, status, payment_method, card_last_four, card_brand, 
          card_holder_hash, failure_reason, idempotency_key)
         VALUES ($1, $2, $3, $4, 'FAILED', 'CARD', $5, $6, $7, $8, $9)
         ON CONFLICT (idempotency_key) DO NOTHING
         RETURNING id`,
        [
          paymentId,
          bookingId,
          amount,
          currency,
          lastFour,
          cardBrand,
          cardholderHash,
          gatewayResult.message,
          idempotencyKey || null,
        ]
      );

      if (result.rows.length === 0) return sendStoredResult(res, await findByIdempotencyKey(idempotencyKey));

      console.log(`Payment ${paymentId} FAILED: ${gatewayResult.error}`);

      return res.status(402).json({
        error: 'Payment declined',
        code: gatewayResult.error,
        message: gatewayResult.message,
      });
    }
  } catch (err) {
    console.error('Payment error:', err.message);
    res.status(500).json({ error: 'Payment processing failed', message: err.message });
  }
});

/**
 * @swagger
 * /payments/{id}:
 *   get:
 *     summary: Get payment details by ID
 *     tags: [Payments]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Payment details }
 *       404: { description: Not found }
 */
router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM payments WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

/**
 * @swagger
 * /payments:
 *   get:
 *     summary: List payments (filter by booking, status)
 *     tags: [Payments]
 *     parameters:
 *       - in: query
 *         name: bookingId
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         schema: { type: string }
 *     responses:
 *       200: { description: List of payments }
 */
router.get('/', async (req, res) => {
  try {
    const { bookingId, status } = req.query;
    let query = 'SELECT * FROM payments WHERE 1=1';
    const params = [];

    if (bookingId) {
      params.push(bookingId);
      query += ` AND booking_id = $${params.length}`;
    }
    if (status) {
      params.push(status.toUpperCase());
      query += ` AND status = $${params.length}`;
    }

    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, params);
    res.json({ count: result.rows.length, payments: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

/**
 * @swagger
 * /payments/{id}/refund:
 *   post:
 *     summary: Refund a payment
 *     description: Issues a full or partial refund. Cancelling a booking does not refund it automatically.
 *     tags: [Payments]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               amount: { type: number, description: Remaining balance if omitted }
 *               reason: { type: string }
 *     responses:
 *       200: { description: Refund processed }
 *       400: { description: Cannot refund (not completed / over-refund) }
 *       404: { description: Payment not found }
 */
router.post('/:id/refund', validateRefund, async (req, res) => {
  try {
    const payment = await pool.query('SELECT * FROM payments WHERE id = $1', [req.params.id]);
    if (payment.rows.length === 0) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    const p = payment.rows[0];

    if (!['COMPLETED', 'PARTIALLY_REFUNDED'].includes(p.status)) {
      return res.status(400).json({ error: `Cannot refund - payment status is ${p.status}` });
    }

    // Work in cents so repeated partial refunds never drift through float rounding
    const toCents = (value) => Math.round((parseFloat(value) || 0) * 100);
    const paidCents = toCents(p.amount);
    const refundedCents = toCents(p.refunded_amount);
    const refundCents = req.body.amount ? toCents(req.body.amount) : paidCents - refundedCents;
    const refundAmount = refundCents / 100;
    const alreadyRefunded = refundedCents / 100;

    if (refundedCents + refundCents > paidCents) {
      return res.status(400).json({
        error: 'Refund exceeds payment amount',
        paymentAmount: p.amount,
        alreadyRefunded,
        requestedRefund: refundAmount,
      });
    }

    const newRefundedAmount = (refundedCents + refundCents) / 100;
    const newStatus = refundedCents + refundCents === paidCents ? 'REFUNDED' : 'PARTIALLY_REFUNDED';

    const result = await pool.query(
      `UPDATE payments 
       SET refunded_amount = $1, status = $2, refunded_at = NOW(), updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [newRefundedAmount, newStatus, req.params.id]
    );

    console.log(`Refund processed for ${p.id}: $${refundAmount} (${req.body.reason || 'no reason given'})`);

    res.json({
      message: 'Refund processed successfully',
      payment: result.rows[0],
      refundAmount,
      totalRefunded: newRefundedAmount,
    });
  } catch (err) {
    res.status(500).json({ error: 'Refund failed', message: err.message });
  }
});

module.exports = router;
