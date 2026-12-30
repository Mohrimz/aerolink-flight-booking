// flight-service/src/routes/flights.js
// Database-backed flight endpoints using PostgreSQL

const express = require('express');
const router = express.Router();
const pool = require('../db');

/**
 * @swagger
 * components:
 *   schemas:
 *     Flight:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           example: FL001
 *         flightNumber:
 *           type: string
 *           example: AL101
 *         origin:
 *           type: string
 *         destination:
 *           type: string
 *         availableSeats:
 *           type: integer
 *         price:
 *           type: number
 */

// ============================================================
// PUBLIC ENDPOINTS
// ============================================================

/**
 * @swagger
 * /flights:
 *   get:
 *     summary: Get all flights
 *     tags: [Flights]
 *     parameters:
 *       - in: query
 *         name: origin
 *         schema: { type: string }
 *       - in: query
 *         name: destination
 *         schema: { type: string }
 *     responses:
 *       200: { description: A list of flights }
 */
router.get('/', async (req, res) => {
  try {
    const { origin, destination } = req.query;
    let query = 'SELECT * FROM flights WHERE 1=1';
    const params = [];

    if (origin) {
      params.push(origin.toUpperCase());
      query += ` AND origin = $${params.length}`;
    }
    if (destination) {
      params.push(destination.toUpperCase());
      query += ` AND destination = $${params.length}`;
    }
    query += ' ORDER BY departure_time';

    const result = await pool.query(query, params);
    res.json({
      count: result.rows.length,
      flights: result.rows,
    });
  } catch (err) {
    console.error('GET /flights error:', err.message);
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

/**
 * @swagger
 * /flights/{id}:
 *   get:
 *     summary: Get a specific flight by ID
 *     tags: [Flights]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Flight details }
 *       404: { description: Flight not found }
 */
router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM flights WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Flight not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

/**
 * @swagger
 * /flights/{id}/seats:
 *   get:
 *     summary: Get seat availability for a flight
 *     tags: [Flights]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Seat availability info }
 *       404: { description: Flight not found }
 */
router.get('/:id/seats', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, flight_number, total_seats, available_seats FROM flights WHERE id = $1',
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Flight not found' });
    }
    const f = result.rows[0];
    res.json({
      flightId: f.id,
      flightNumber: f.flight_number,
      totalSeats: f.total_seats,
      availableSeats: f.available_seats,
      occupiedSeats: f.total_seats - f.available_seats,
      occupancyRate: (((f.total_seats - f.available_seats) / f.total_seats) * 100).toFixed(1) + '%',
    });
  } catch (err) {
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

/**
 * @swagger
 * /flights/{id}/book-seat:
 *   post:
 *     summary: Reserve a seat (Saga step)
 *     tags: [Flights]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Seat reserved }
 *       400: { description: No seats available }
 *       404: { description: Flight not found }
 */
router.post('/:id/book-seat', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN'); // Start transaction

    // Lock the row to prevent race conditions (concurrent bookings)
    const result = await client.query('SELECT available_seats, flight_number FROM flights WHERE id = $1 FOR UPDATE', [
      req.params.id,
    ]);

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Flight not found' });
    }

    if (result.rows[0].available_seats <= 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'No seats available' });
    }

    const updated = await client.query(
      'UPDATE flights SET available_seats = available_seats - 1, updated_at = NOW() WHERE id = $1 RETURNING available_seats, flight_number',
      [req.params.id]
    );

    await client.query('COMMIT');

    console.log(`Seat booked on ${updated.rows[0].flight_number}. Remaining: ${updated.rows[0].available_seats}`);

    res.json({
      message: 'Seat reserved successfully',
      flightId: req.params.id,
      remainingSeats: updated.rows[0].available_seats,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Database error', message: err.message });
  } finally {
    client.release();
  }
});

/**
 * @swagger
 * /flights/{id}/release-seat:
 *   post:
 *     summary: Release a previously reserved seat (Saga compensation)
 *     tags: [Flights]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Seat released }
 *       404: { description: Flight not found }
 */
router.post('/:id/release-seat', async (req, res) => {
  try {
    const result = await pool.query(
      'UPDATE flights SET available_seats = available_seats + 1, updated_at = NOW() WHERE id = $1 RETURNING available_seats, flight_number',
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Flight not found' });
    }
    console.log(`Seat released on ${result.rows[0].flight_number}. Available: ${result.rows[0].available_seats}`);
    res.json({
      message: 'Seat released successfully',
      flightId: req.params.id,
      availableSeats: result.rows[0].available_seats,
    });
  } catch (err) {
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

// ============================================================
// ADMIN ENDPOINTS
// ============================================================

/**
 * @swagger
 * /flights:
 *   post:
 *     summary: Create a new flight (Admin)
 *     tags: [Flights - Admin]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               flightNumber: { type: string, example: AL606 }
 *               origin: { type: string, example: CMB }
 *               destination: { type: string, example: BKK }
 *               departureTime: { type: string, example: "2026-08-01T09:00:00Z" }
 *               arrivalTime: { type: string, example: "2026-08-01T15:30:00Z" }
 *               aircraft: { type: string, example: "Airbus A320" }
 *               totalSeats: { type: integer, example: 180 }
 *               price: { type: number, example: 450 }
 *     responses:
 *       201: { description: Flight created }
 *       400: { description: Invalid input }
 *       409: { description: Duplicate flight number }
 */
router.post('/', async (req, res) => {
  try {
    const { flightNumber, origin, destination, departureTime, arrivalTime, aircraft, totalSeats, price } = req.body;

    if (!flightNumber || !origin || !destination || !departureTime || !arrivalTime || !totalSeats || !price) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['flightNumber', 'origin', 'destination', 'departureTime', 'arrivalTime', 'totalSeats', 'price'],
      });
    }

    // Check duplicates
    const existing = await pool.query('SELECT id FROM flights WHERE flight_number = $1', [flightNumber.toUpperCase()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: `Flight number ${flightNumber} already exists` });
    }

    // Generate next ID
    const countResult = await pool.query('SELECT COUNT(*) FROM flights');
    const newId = `FL${String(parseInt(countResult.rows[0].count) + 1).padStart(3, '0')}`;

    const result = await pool.query(
      `INSERT INTO flights (id, flight_number, origin, destination, departure_time, arrival_time, aircraft, total_seats, available_seats, price)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8, $9) RETURNING *`,
      [
        newId,
        flightNumber.toUpperCase(),
        origin.toUpperCase(),
        destination.toUpperCase(),
        departureTime,
        arrivalTime,
        aircraft || 'TBD',
        totalSeats,
        price,
      ]
    );

    console.log(`New flight created: ${result.rows[0].flight_number}`);
    res.status(201).json({ message: 'Flight created successfully', flight: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

/**
 * @swagger
 * /flights/{id}:
 *   put:
 *     summary: Update flight details (Admin)
 *     tags: [Flights - Admin]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               departureTime: { type: string }
 *               arrivalTime: { type: string }
 *               price: { type: number }
 *               status: { type: string, enum: [SCHEDULED, DELAYED, CANCELLED, BOARDING, DEPARTED] }
 *               aircraft: { type: string }
 *     responses:
 *       200: { description: Updated }
 *       404: { description: Not found }
 */
router.put('/:id', async (req, res) => {
  try {
    const { departureTime, arrivalTime, price, status, aircraft } = req.body;

    const fields = [];
    const values = [];
    let idx = 1;

    if (departureTime) {
      fields.push(`departure_time = $${idx++}`);
      values.push(departureTime);
    }
    if (arrivalTime) {
      fields.push(`arrival_time = $${idx++}`);
      values.push(arrivalTime);
    }
    if (price !== undefined) {
      fields.push(`price = $${idx++}`);
      values.push(price);
    }
    if (status) {
      fields.push(`status = $${idx++}`);
      values.push(status);
    }
    if (aircraft) {
      fields.push(`aircraft = $${idx++}`);
      values.push(aircraft);
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No update fields provided' });
    }

    fields.push(`updated_at = NOW()`);
    values.push(req.params.id);

    const result = await pool.query(`UPDATE flights SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Flight not found' });
    }

    console.log(`Flight ${result.rows[0].flight_number} updated`);
    res.json({ message: 'Flight updated successfully', flight: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

/**
 * @swagger
 * /flights/{id}:
 *   delete:
 *     summary: Cancel/remove a flight (Admin)
 *     tags: [Flights - Admin]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Cancelled }
 *       404: { description: Not found }
 */
router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM flights WHERE id = $1 RETURNING *', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Flight not found' });
    }
    console.log(`Flight cancelled: ${result.rows[0].flight_number}`);
    res.json({ message: 'Flight cancelled successfully', cancelledFlight: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

module.exports = router;
