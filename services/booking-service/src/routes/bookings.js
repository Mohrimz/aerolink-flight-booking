// booking-service/src/routes/bookings.js
// Booking endpoints with Saga pattern orchestration

const express = require('express');
const router = express.Router();
const flightClient = require('../flightClient');
const pool = require('../db');
const { validateBooking } = require('../validators');
const { publishEvent } = require('../eventPublisher');

/**
 * @swagger
 * components:
 *   schemas:
 *     Booking:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         flight_id: { type: string }
 *         passenger_name: { type: string }
 *         passenger_email: { type: string }
 *         total_amount: { type: number }
 *         status: { type: string, enum: [CONFIRMED, CHECKED_IN, CANCELLED] }
 */

/**
 * @swagger
 * /bookings:
 *   post:
 *     summary: Create a new booking (Saga orchestration)
 *     description: |
 *       Orchestrates the booking saga:
 *       1. Validates flight exists in Flight Service
 *       2. Reserves a seat (calls Flight Service)
 *       3. Creates booking record in database
 *       If any step fails, compensating actions are triggered.
 *     tags: [Bookings]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [flightId, passengerName, passengerEmail]
 *             properties:
 *               flightId: { type: string, example: FL001 }
 *               passengerName: { type: string, example: "Rimzan Mohamed" }
 *               passengerEmail: { type: string, example: "rimzan@example.com" }
 *               passengerPhone: { type: string, example: "+94771234567" }
 *               seatNumber: { type: string, example: "12A" }
 *     responses:
 *       201: { description: Booking created }
 *       400: { description: Invalid input or no seats available }
 *       404: { description: Flight not found }
 *       409: { description: Seat already taken }
 *       500: { description: Booking failed - rolled back }
 */
router.post('/', validateBooking, async (req, res) => {
  const { flightId, passengerName, passengerEmail, passengerPhone, seatNumber } = req.body;

  let seatReserved = false;

  try {
    // ===== SAGA STEP 1: Get flight from Flight Service =====
    console.log(`Saga Step 1: Fetching flight ${flightId}...`);

    let flight;
    try {
      flight = await flightClient.getFlight(flightId);
      console.log(`Flight found: ${flight.flight_number} (${flight.origin} → ${flight.destination})`);
    } catch (err) {
      if (err.response && err.response.status === 404) {
        return res.status(404).json({ error: 'Flight not found', flightId });
      }
      console.error(`Flight Service unreachable:`, err.message);
      return res.status(503).json({ error: 'Flight Service unavailable', message: err.message });
    }

    // ===== SAGA STEP 2: Reserve a seat =====
    console.log(`Saga Step 2: Reserving seat on ${flight.flight_number}...`);

    try {
      const reserveResult = await flightClient.bookSeat(flightId);
      seatReserved = true;
      console.log(`Seat reserved. Remaining: ${reserveResult.remainingSeats}`);
    } catch (err) {
      if (err.response && err.response.status === 400) {
        return res.status(400).json({ error: 'No seats available on this flight' });
      }
      throw err;
    }

    // ===== SAGA STEP 3: Create booking record =====
    console.log(`Saga Step 3: Creating booking record...`);

    const idResult = await pool.query("SELECT nextval('booking_id_seq')");
    const bookingId = `BK${String(idResult.rows[0].nextval).padStart(5, '0')}`;

    const result = await pool.query(
      `INSERT INTO bookings 
       (id, flight_id, flight_number, passenger_name, passenger_email, passenger_phone, seat_number, total_amount, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        bookingId,
        flightId,
        flight.flight_number,
        passengerName,
        passengerEmail,
        passengerPhone || null,
        seatNumber || null,
        flight.price,
        'CONFIRMED',
      ]
    );

    const booking = result.rows[0];
    console.log(`Booking ${bookingId} CONFIRMED for ${passengerName} on ${flight.flight_number}`);

    // Publish event for Notification Service
    await publishEvent('booking.created', {
      bookingId,
      passengerName,
      passengerEmail,
      passengerPhone,
      flightId,
      flightNumber: flight.flight_number,
      origin: flight.origin,
      destination: flight.destination,
      departureTime: flight.departure_time,
      seatNumber,
      totalAmount: flight.price,
    });

    res.status(201).json({
      message: 'Booking confirmed',
      booking,
      flight: {
        flightNumber: flight.flight_number,
        origin: flight.origin,
        destination: flight.destination,
        departureTime: flight.departure_time,
      },
    });
  } catch (err) {
    console.error(`Booking failed:`, err.message);

    // SAGA COMPENSATION: Rollback
    if (seatReserved) {
      console.log(`Compensating: Releasing reserved seat on ${flightId}...`);
      try {
        await flightClient.releaseSeat(flightId);
        console.log(`Compensation successful: seat released`);
      } catch (compErr) {
        console.error(`CRITICAL: Failed to compensate:`, compErr.message);
      }
    }

    // The database accepts each seat only once per flight, however close together the requests are
    if (err.code === '23505' && err.constraint === 'uq_bookings_seat') {
      return res.status(409).json({ error: `Seat ${seatNumber} is already taken`, compensated: seatReserved });
    }

    res.status(500).json({ error: 'Booking failed', message: err.message, compensated: seatReserved });
  }
});

/**
 * @swagger
 * /bookings:
 *   get:
 *     summary: List all bookings
 *     tags: [Bookings]
 *     parameters:
 *       - in: query
 *         name: email
 *         schema: { type: string }
 *       - in: query
 *         name: flightId
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         schema: { type: string }
 *     responses:
 *       200: { description: List of bookings }
 */
router.get('/', async (req, res) => {
  try {
    const { email, flightId, status } = req.query;
    let query = 'SELECT * FROM bookings WHERE 1=1';
    const params = [];

    if (email) {
      params.push(email);
      query += ` AND passenger_email = $${params.length}`;
    }
    if (flightId) {
      params.push(flightId);
      query += ` AND flight_id = $${params.length}`;
    }
    if (status) {
      params.push(status.toUpperCase());
      query += ` AND status = $${params.length}`;
    }

    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, params);
    res.json({ count: result.rows.length, bookings: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

/**
 * @swagger
 * /bookings/{id}:
 *   get:
 *     summary: Get a specific booking
 *     tags: [Bookings]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Booking details }
 *       404: { description: Not found }
 */
router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM bookings WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

/**
 * @swagger
 * /bookings/{id}:
 *   delete:
 *     summary: Cancel a booking (triggers Saga compensation)
 *     tags: [Bookings]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Cancelled }
 *       404: { description: Not found }
 *       400: { description: Already cancelled }
 */
router.delete('/:id', async (req, res) => {
  try {
    const findResult = await pool.query('SELECT * FROM bookings WHERE id = $1', [req.params.id]);
    if (findResult.rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const booking = findResult.rows[0];
    if (booking.status === 'CANCELLED') {
      return res.status(400).json({ error: 'Booking already cancelled' });
    }

    await pool.query(
      `UPDATE bookings SET status = 'CANCELLED', cancelled_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [req.params.id]
    );

    // Compensating action: release seat
    let seatReleased = false;
    try {
      await flightClient.releaseSeat(booking.flight_id);
      seatReleased = true;
      console.log(`Seat released for cancelled booking ${booking.id}`);
    } catch (err) {
      console.error(`Failed to release seat:`, err.message);
    }

    console.log(`Booking ${booking.id} cancelled`);

    // Publish event for Notification Service
    await publishEvent('booking.cancelled', {
      bookingId: booking.id,
      passengerName: booking.passenger_name,
      passengerEmail: booking.passenger_email,
      flightId: booking.flight_id,
    });

    res.json({ message: 'Booking cancelled successfully', bookingId: booking.id, seatReleased });
  } catch (err) {
    res.status(500).json({ error: 'Cancellation failed', message: err.message });
  }
});

/**
 * @swagger
 * /bookings/{id}/check-in:
 *   put:
 *     summary: Check in a passenger
 *     tags: [Bookings]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Checked in }
 *       404: { description: Not found }
 *       400: { description: Cannot check in }
 */
router.put('/:id/check-in', async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE bookings SET status = 'CHECKED_IN', updated_at = NOW() 
       WHERE id = $1 AND status = 'CONFIRMED' RETURNING *`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      const check = await pool.query('SELECT status FROM bookings WHERE id = $1', [req.params.id]);
      if (check.rows.length === 0) return res.status(404).json({ error: 'Booking not found' });
      return res.status(400).json({ error: `Cannot check in - status is ${check.rows[0].status}` });
    }

    console.log(`Passenger checked in for booking ${req.params.id}`);
    res.json({ message: 'Checked in successfully', booking: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Check-in failed', message: err.message });
  }
});

module.exports = router;
