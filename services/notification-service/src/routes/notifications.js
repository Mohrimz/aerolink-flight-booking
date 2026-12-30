// notification-service/src/routes/notifications.js
// REST endpoints to view notification history

const express = require('express');
const router = express.Router();
const pool = require('../db');

/**
 * @swagger
 * /notifications:
 *   get:
 *     summary: List notifications (filter by recipient, type, booking)
 *     tags: [Notifications]
 *     parameters:
 *       - in: query
 *         name: email
 *         schema: { type: string }
 *       - in: query
 *         name: eventType
 *         schema: { type: string }
 *       - in: query
 *         name: bookingId
 *         schema: { type: string }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 50 }
 *     responses:
 *       200: { description: List of notifications }
 */
router.get('/', async (req, res) => {
  try {
    const { email, eventType, bookingId, limit } = req.query;
    let query = 'SELECT * FROM notifications WHERE 1=1';
    const params = [];

    if (email) {
      params.push(email);
      query += ` AND recipient_email = $${params.length}`;
    }
    if (eventType) {
      params.push(eventType);
      query += ` AND event_type = $${params.length}`;
    }
    if (bookingId) {
      params.push(bookingId);
      query += ` AND related_booking_id = $${params.length}`;
    }

    query += ` ORDER BY sent_at DESC LIMIT $${params.length + 1}`;
    params.push(parseInt(limit) || 50);

    const result = await pool.query(query, params);
    res.json({ count: result.rows.length, notifications: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

/**
 * @swagger
 * /notifications/{id}:
 *   get:
 *     summary: Get a specific notification by ID
 *     tags: [Notifications]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Notification details }
 *       404: { description: Not found }
 */
router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM notifications WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Database error', message: err.message });
  }
});

module.exports = router;
