// auth-service/src/routes/users.js
// User management endpoints (admin only / self)

const express = require('express');
const router = express.Router();
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

/**
 * @swagger
 * /users:
 *   get:
 *     summary: List all users (ADMIN only)
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: List of users }
 *       403: { description: Forbidden - admin only }
 */
router.get('/', requireAuth, requireRole('ADMIN'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, email, first_name, last_name, role, status, email_verified, last_login_at, created_at
       FROM users ORDER BY created_at DESC`
    );
    res.json({ count: result.rows.length, users: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users', message: err.message });
  }
});

/**
 * @swagger
 * /users/{id}:
 *   get:
 *     summary: Get user by ID (own profile or ADMIN)
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: User details }
 *       403: { description: Forbidden }
 *       404: { description: Not found }
 */
router.get('/:id', requireAuth, async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN' && req.user.id !== req.params.id) {
      return res.status(403).json({ error: 'Forbidden - can only view your own profile' });
    }
    
    const result = await pool.query(
      'SELECT id, email, first_name, last_name, phone, role, status, created_at FROM users WHERE id = $1',
      [req.params.id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch user', message: err.message });
  }
});

module.exports = router;
