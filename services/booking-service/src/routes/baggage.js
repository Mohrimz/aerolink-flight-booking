// booking-service/src/routes/baggage.js
// Baggage tracking: every status change is published as an event so passengers
// receive real-time updates through the notification service

const express = require('express');
const router = express.Router();
const pool = require('../db');
const { publishEvent } = require('../eventPublisher');
const Joi = require('joi');

// ============================================================
// VALIDATION SCHEMAS
// ============================================================

const checkinSchema = Joi.object({
  weightKg: Joi.number().positive().max(50).required()
    .messages({ 'number.max': 'Single bag cannot exceed 50kg (airline limit)' }),
  baggageType: Joi.string().valid('CHECKED', 'CARRY_ON', 'OVERSIZED').default('CHECKED'),
  currentLocation: Joi.string().max(100).optional()
});

const statusUpdateSchema = Joi.object({
  status: Joi.string().valid('CHECKED_IN', 'SECURITY_SCAN', 'LOADED', 'IN_TRANSIT', 'ARRIVED', 'COLLECTED', 'LOST').required(),
  currentLocation: Joi.string().max(100).optional()
});

function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.details.map(d => ({ field: d.path.join('.'), message: d.message }))
      });
    }
    req.body = value;
    next();
  };
}

// ============================================================
// CHECK-IN BAGGAGE
// ============================================================

/**
 * @swagger
 * /bookings/{bookingId}/baggage:
 *   post:
 *     summary: Check in baggage for a booking
 *     description: |
 *       Registers a piece of baggage at the airport counter. Generates a unique tag ID
 *       and publishes a 'baggage.checkedin' event for real-time tracking notifications.
 *     tags: [Baggage]
 *     parameters:
 *       - in: path
 *         name: bookingId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [weightKg]
 *             properties:
 *               weightKg: { type: number, example: 23.5 }
 *               baggageType: { type: string, enum: [CHECKED, CARRY_ON, OVERSIZED], example: CHECKED }
 *               currentLocation: { type: string, example: "LHR Terminal 5" }
 *     responses:
 *       201: { description: Baggage checked in with tag ID }
 *       404: { description: Booking not found }
 *       400: { description: Invalid input or booking not CONFIRMED }
 */
router.post('/bookings/:bookingId/baggage', validate(checkinSchema), async (req, res) => {
  const { bookingId } = req.params;
  const { weightKg, baggageType, currentLocation } = req.body;
  
  try {
    // Verify booking exists and is confirmed
    const bookingResult = await pool.query('SELECT * FROM bookings WHERE id = $1', [bookingId]);
    if (bookingResult.rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    
    const booking = bookingResult.rows[0];
    if (booking.status !== 'CONFIRMED' && booking.status !== 'CHECKED_IN') {
      return res.status(400).json({ 
        error: `Cannot check in baggage - booking status is ${booking.status}` 
      });
    }
    
    // Generate unique tag ID (real-world format: AIRLINE+FLIGHT+SEQUENCE)
    const countResult = await pool.query(
      'SELECT COUNT(*) FROM baggage WHERE flight_id = $1',
      [booking.flight_id]
    );
    const sequence = String(parseInt(countResult.rows[0].count) + 1).padStart(3, '0');
    const tagId = `BAG-${booking.flight_number}-${sequence}`;
    
    // Insert baggage record
    const result = await pool.query(
      `INSERT INTO baggage 
       (tag_id, booking_id, flight_id, weight_kg, baggage_type, status, current_location, last_scanned_at)
       VALUES ($1, $2, $3, $4, $5, 'CHECKED_IN', $6, NOW())
       RETURNING *`,
      [tagId, bookingId, booking.flight_id, weightKg, baggageType, currentLocation || 'Check-in Counter']
    );
    
    const baggage = result.rows[0];
    console.log(`Baggage ${tagId} checked in for booking ${bookingId} (${weightKg}kg)`);
    
    // Publish event for Notification Service
    await publishEvent('baggage.checkedin', {
      tagId,
      bookingId,
      flightId: booking.flight_id,
      flightNumber: booking.flight_number,
      passengerName: booking.passenger_name,
      passengerEmail: booking.passenger_email,
      weightKg,
      checkedInAt: baggage.checked_in_at
    });
    
    res.status(201).json({
      message: 'Baggage checked in successfully',
      baggage,
      note: `Please keep your tag ID safe: ${tagId}`
    });
  } catch (err) {
    console.error('Baggage check-in error:', err.message);
    res.status(500).json({ error: 'Baggage check-in failed', message: err.message });
  }
});

// ============================================================
// LIST BAGGAGE FOR A BOOKING
// ============================================================

/**
 * @swagger
 * /bookings/{bookingId}/baggage:
 *   get:
 *     summary: Get all baggage for a booking
 *     tags: [Baggage]
 *     parameters:
 *       - in: path
 *         name: bookingId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: List of baggage items }
 *       404: { description: Booking not found }
 */
router.get('/bookings/:bookingId/baggage', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM baggage WHERE booking_id = $1 ORDER BY checked_in_at',
      [req.params.bookingId]
    );
    
    res.json({
      bookingId: req.params.bookingId,
      count: result.rows.length,
      totalWeightKg: result.rows.reduce((sum, b) => sum + parseFloat(b.weight_kg || 0), 0),
      baggage: result.rows
    });
  } catch (err) {
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

// ============================================================
// TRACK A SPECIFIC BAG
// ============================================================

/**
 * @swagger
 * /baggage/{tagId}:
 *   get:
 *     summary: Track a piece of baggage by tag ID
 *     description: Real-time tracking — passengers can check where their bag is right now.
 *     tags: [Baggage]
 *     parameters:
 *       - in: path
 *         name: tagId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Baggage status and location }
 *       404: { description: Baggage not found }
 */
router.get('/baggage/:tagId', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT b.*, bk.passenger_name, bk.passenger_email, bk.flight_number
       FROM baggage b
       JOIN bookings bk ON b.booking_id = bk.id
       WHERE b.tag_id = $1`,
      [req.params.tagId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Baggage not found' });
    }
    
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

// ============================================================
// UPDATE BAGGAGE STATUS (called by airport scanners)
// ============================================================

/**
 * @swagger
 * /baggage/{tagId}/status:
 *   put:
 *     summary: Update baggage status (scanner check-in)
 *     description: |
 *       Called by airport scanners when baggage moves through stations.
 *       Publishes 'baggage.status_updated' event for real-time passenger notifications.
 *     tags: [Baggage]
 *     parameters:
 *       - in: path
 *         name: tagId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status: 
 *                 type: string
 *                 enum: [CHECKED_IN, SECURITY_SCAN, LOADED, IN_TRANSIT, ARRIVED, COLLECTED, LOST]
 *                 example: LOADED
 *               currentLocation:
 *                 type: string
 *                 example: "LHR Gate 22"
 *     responses:
 *       200: { description: Status updated }
 *       404: { description: Not found }
 */
router.put('/baggage/:tagId/status', validate(statusUpdateSchema), async (req, res) => {
  const { tagId } = req.params;
  const { status, currentLocation } = req.body;
  
  try {
    // Get current state for the event
    const beforeResult = await pool.query(
      `SELECT b.*, bk.passenger_email, bk.passenger_name, bk.flight_number
       FROM baggage b
       JOIN bookings bk ON b.booking_id = bk.id
       WHERE b.tag_id = $1`,
      [tagId]
    );
    
    if (beforeResult.rows.length === 0) {
      return res.status(404).json({ error: 'Baggage not found' });
    }
    
    const before = beforeResult.rows[0];
    
    // Update status
    const result = await pool.query(
      `UPDATE baggage 
       SET status = $1, current_location = $2, last_scanned_at = NOW(), updated_at = NOW()
       WHERE tag_id = $3
       RETURNING *`,
      [status, currentLocation || before.current_location, tagId]
    );
    
    const updated = result.rows[0];
    console.log(`${tagId}: ${before.status} → ${status} @ ${currentLocation || 'unchanged'}`);
    
    // Publish event for Notification Service
    await publishEvent('baggage.status_updated', {
      tagId,
      bookingId: updated.booking_id,
      flightId: updated.flight_id,
      flightNumber: before.flight_number,
      passengerName: before.passenger_name,
      passengerEmail: before.passenger_email,
      previousStatus: before.status,
      newStatus: status,
      currentLocation: currentLocation || before.current_location,
      scannedAt: updated.last_scanned_at
    });
    
    res.json({
      message: 'Baggage status updated',
      previousStatus: before.status,
      baggage: updated
    });
  } catch (err) {
    console.error('Baggage status update error:', err.message);
    res.status(500).json({ error: 'Status update failed', message: err.message });
  }
});

module.exports = router;
