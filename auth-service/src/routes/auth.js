// auth-service/src/routes/auth.js
// Authentication endpoints: register, login, refresh, logout, me

const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const pool = require('../db');
const { generateAccessToken, generateRefreshToken, getRefreshTokenExpiry } = require('../utils/jwt');
const { validateRegister, validateLogin, validateRefresh } = require('../validators');
const { requireAuth } = require('../middleware/auth');

const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS) || 10;

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new user account
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password, firstName, lastName]
 *             properties:
 *               email: { type: string, example: rimzan@example.com }
 *               password: { type: string, example: "SecurePass123" }
 *               firstName: { type: string, example: Rimzan }
 *               lastName: { type: string, example: Mohamed }
 *               phone: { type: string, example: "+94771234567" }
 *     responses:
 *       201: { description: User created }
 *       409: { description: Email already exists }
 *       400: { description: Validation failed }
 */
router.post('/register', validateRegister, async (req, res) => {
  try {
    const { email, password, firstName, lastName, phone } = req.body;
    
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    
    const countResult = await pool.query('SELECT COUNT(*) FROM users');
    const userId = `USR${String(parseInt(countResult.rows[0].count) + 1).padStart(5, '0')}`;
    
    const result = await pool.query(
      `INSERT INTO users (id, email, password_hash, first_name, last_name, phone, role, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'CUSTOMER', 'ACTIVE')
       RETURNING id, email, first_name, last_name, role, created_at`,
      [userId, email.toLowerCase(), passwordHash, firstName, lastName, phone || null]
    );
    
    console.log(`✅ New user registered: ${email} (${userId})`);
    
    res.status(201).json({
      message: 'User registered successfully',
      user: result.rows[0]
    });
  } catch (err) {
    console.error('Register error:', err.message);
    res.status(500).json({ error: 'Registration failed', message: err.message });
  }
});

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login and receive JWT tokens
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, example: admin@aerolink.com }
 *               password: { type: string, example: password }
 *     responses:
 *       200: { description: Login successful, tokens issued }
 *       401: { description: Invalid credentials }
 */
router.post('/login', validateLogin, async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const result = await pool.query(
      'SELECT * FROM users WHERE email = $1 AND status = $2',
      [email.toLowerCase(), 'ACTIVE']
    );
    
    if (result.rows.length === 0) {
      console.log(`🚫 Failed login: ${email} (user not found)`);
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const user = result.rows[0];
    
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      console.log(`🚫 Failed login: ${email} (wrong password)`);
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken();
    const refreshExpiry = getRefreshTokenExpiry();
    
    await pool.query(
      'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, refreshToken, refreshExpiry]
    );
    
    await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]);
    
    console.log(`✅ User logged in: ${email} (${user.role})`);
    
    res.json({
      message: 'Login successful',
      accessToken,
      refreshToken,
      expiresIn: process.env.JWT_EXPIRY || '15m',
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role
      }
    });
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ error: 'Login failed', message: err.message });
  }
});

/**
 * @swagger
 * /auth/refresh:
 *   post:
 *     summary: Refresh access token using refresh token
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken: { type: string }
 *     responses:
 *       200: { description: New access token }
 *       401: { description: Invalid token }
 */
router.post('/refresh', validateRefresh, async (req, res) => {
  try {
    const { refreshToken } = req.body;
    
    const result = await pool.query(
      `SELECT rt.*, u.email, u.role, u.status 
       FROM refresh_tokens rt
       JOIN users u ON rt.user_id = u.id
       WHERE rt.token = $1 AND rt.revoked = FALSE AND rt.expires_at > NOW() AND u.status = 'ACTIVE'`,
      [refreshToken]
    );
    
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid or expired refresh token' });
    }
    
    const tokenData = result.rows[0];
    const newAccessToken = generateAccessToken({
      id: tokenData.user_id,
      email: tokenData.email,
      role: tokenData.role
    });
    
    console.log(`🔄 Token refreshed for ${tokenData.email}`);
    res.json({ accessToken: newAccessToken, expiresIn: process.env.JWT_EXPIRY || '15m' });
  } catch (err) {
    res.status(500).json({ error: 'Token refresh failed', message: err.message });
  }
});

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Logout and revoke refresh token
 *     tags: [Authentication]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken: { type: string }
 *     responses:
 *       200: { description: Logged out }
 */
router.post('/logout', requireAuth, async (req, res) => {
  try {
    const { refreshToken } = req.body;
    
    if (refreshToken) {
      await pool.query(
        'UPDATE refresh_tokens SET revoked = TRUE WHERE token = $1 AND user_id = $2',
        [refreshToken, req.user.id]
      );
    }
    
    console.log(`👋 User logged out: ${req.user.email}`);
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Logout failed', message: err.message });
  }
});

/**
 * @swagger
 * /auth/me:
 *   get:
 *     summary: Get current authenticated user
 *     tags: [Authentication]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Current user profile }
 *       401: { description: Not authenticated }
 */
router.get('/me', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, email, first_name, last_name, phone, role, status, email_verified, last_login_at, created_at FROM users WHERE id = $1',
      [req.user.id]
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