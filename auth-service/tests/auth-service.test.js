// auth-service/tests/auth-service.test.js
// Unit + route tests for the Auth Service (JWT, RBAC, validation, login).

const request = require('supertest');
const bcrypt = require('bcrypt');

// Mock the database before importing anything that uses it
jest.mock('../src/db', () => ({ query: jest.fn() }));

const pool = require('../src/db');
const app = require('../src/index');
const {
  generateAccessToken,
  generateRefreshToken,
  getRefreshTokenExpiry,
  verifyAccessToken,
} = require('../src/utils/jwt');
const { requireAuth, requireRole } = require('../src/middleware/auth');

afterEach(() => jest.clearAllMocks());

// ============================================================
// PURE UNIT TESTS — JWT utilities (no DB, no HTTP)
// ============================================================
describe('JWT utilities', () => {
  const fakeUser = { id: 'USR00001', email: 'test@aerolink.com', role: 'CUSTOMER' };

  test('generateAccessToken produces a verifiable token with correct claims', () => {
    const token = generateAccessToken(fakeUser);
    expect(typeof token).toBe('string');

    const decoded = verifyAccessToken(token);
    expect(decoded.sub).toBe('USR00001');
    expect(decoded.email).toBe('test@aerolink.com');
    expect(decoded.role).toBe('CUSTOMER');
    expect(decoded.type).toBe('access');
  });

  test('verifyAccessToken rejects a tampered token', () => {
    const token = generateAccessToken(fakeUser);
    const tampered = token.slice(0, -3) + 'xyz';
    expect(() => verifyAccessToken(tampered)).toThrow();
  });

  test('verifyAccessToken rejects a token signed with the wrong secret', () => {
    const jwt = require('jsonwebtoken');
    const bad = jwt.sign({ sub: 'x', type: 'access' }, 'wrong-secret');
    expect(() => verifyAccessToken(bad)).toThrow();
  });

  test('generateRefreshToken returns a 128-char hex string', () => {
    const t = generateRefreshToken();
    expect(t).toMatch(/^[a-f0-9]{128}$/);
  });

  test('getRefreshTokenExpiry returns a future date', () => {
    const expiry = getRefreshTokenExpiry();
    expect(expiry instanceof Date).toBe(true);
    expect(expiry.getTime()).toBeGreaterThan(Date.now());
  });
});

// ============================================================
// PURE UNIT TESTS — RBAC middleware
// ============================================================
describe('RBAC middleware (requireRole)', () => {
  function mockResponse() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
  }

  test('allows a user with the required role', () => {
    const req = { user: { role: 'ADMIN', email: 'a@a.com' } };
    const res = mockResponse();
    const next = jest.fn();

    requireRole('ADMIN')(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  test('blocks a user without the required role (403)', () => {
    const req = { user: { role: 'CUSTOMER', email: 'c@c.com' } };
    const res = mockResponse();
    const next = jest.fn();

    requireRole('ADMIN')(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  test('rejects when no user is present (401)', () => {
    const req = {};
    const res = mockResponse();
    const next = jest.fn();

    requireRole('ADMIN')(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
  });
});

// ============================================================
// PURE UNIT TESTS — requireAuth middleware
// ============================================================
describe('requireAuth middleware', () => {
  function mockResponse() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
  }

  test('rejects request with no Authorization header (401)', () => {
    const req = { headers: {} };
    const res = mockResponse();
    const next = jest.fn();

    requireAuth(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('accepts a valid Bearer token and sets req.user', () => {
    const token = generateAccessToken({ id: 'USR1', email: 'u@u.com', role: 'CUSTOMER' });
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = mockResponse();
    const next = jest.fn();

    requireAuth(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.user.email).toBe('u@u.com');
    expect(req.user.role).toBe('CUSTOMER');
  });

  test('rejects an invalid token (401)', () => {
    const req = { headers: { authorization: 'Bearer not.a.real.token' } };
    const res = mockResponse();
    const next = jest.fn();

    requireAuth(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
  });
});

// ============================================================
// ROUTE TESTS — register & login (DB mocked)
// ============================================================
describe('POST /auth/register', () => {
  test('rejects invalid input (400) — weak password', async () => {
    const res = await request(app).post('/auth/register').send({
      email: 'bad', password: '123', firstName: 'A', lastName: 'B',
    });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  test('returns 409 when email already exists', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 'USR00001' }] }); // existing user found

    const res = await request(app).post('/auth/register').send({
      email: 'taken@aerolink.com', password: 'SecurePass123',
      firstName: 'Rimzan', lastName: 'Mohamed',
    });
    expect(res.statusCode).toBe(409);
    expect(res.body.error).toBe('Email already registered');
  });

  test('registers a new user (201) and does not return the password hash', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [] })                  // no existing user
      .mockResolvedValueOnce({ rows: [{ count: '5' }] })    // count for ID generation
      .mockResolvedValueOnce({                              // INSERT RETURNING
        rows: [{
          id: 'USR00006', email: 'new@aerolink.com',
          first_name: 'New', last_name: 'User', role: 'CUSTOMER',
          created_at: new Date().toISOString(),
        }],
      });

    const res = await request(app).post('/auth/register').send({
      email: 'new@aerolink.com', password: 'SecurePass123',
      firstName: 'New', lastName: 'User',
    });
    expect(res.statusCode).toBe(201);
    expect(res.body.user.email).toBe('new@aerolink.com');
    expect(res.body.user.password_hash).toBeUndefined(); // security: never return hash
  });
});

describe('POST /auth/login', () => {
  test('returns 401 for unknown user', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] }); // no user

    const res = await request(app).post('/auth/login').send({
      email: 'ghost@aerolink.com', password: 'SecurePass123',
    });
    expect(res.statusCode).toBe(401);
    expect(res.body.error).toBe('Invalid credentials');
  });

  test('returns 401 for wrong password', async () => {
    const hash = await bcrypt.hash('CorrectPass123', 10);
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 'USR1', email: 'u@a.com', password_hash: hash, role: 'CUSTOMER',
               first_name: 'U', last_name: 'A' }],
    });

    const res = await request(app).post('/auth/login').send({
      email: 'u@a.com', password: 'WrongPass123',
    });
    expect(res.statusCode).toBe(401);
  });

  test('returns tokens for valid credentials', async () => {
    const hash = await bcrypt.hash('SecurePass123', 10);
    pool.query
      .mockResolvedValueOnce({                               // SELECT user
        rows: [{ id: 'USR1', email: 'u@a.com', password_hash: hash, role: 'CUSTOMER',
                 first_name: 'U', last_name: 'A' }],
      })
      .mockResolvedValueOnce({})                             // INSERT refresh token
      .mockResolvedValueOnce({});                            // UPDATE last_login_at

    const res = await request(app).post('/auth/login').send({
      email: 'u@a.com', password: 'SecurePass123',
    });
    expect(res.statusCode).toBe(200);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.refreshToken).toBeDefined();
    expect(res.body.user.role).toBe('CUSTOMER');
  });
});