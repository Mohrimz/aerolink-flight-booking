// auth-service/src/utils/jwt.js
// JWT token generation and verification

const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-do-not-use-in-prod';
const JWT_EXPIRY = process.env.JWT_EXPIRY || '15m';
const REFRESH_TOKEN_EXPIRY = process.env.REFRESH_TOKEN_EXPIRY || '7d';

function generateAccessToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      type: 'access',
    },
    JWT_SECRET,
    {
      expiresIn: JWT_EXPIRY,
      issuer: 'aerolink-auth-service',
      audience: 'aerolink-services',
    }
  );
}

function generateRefreshToken() {
  return crypto.randomBytes(64).toString('hex');
}

function getRefreshTokenExpiry() {
  const days = parseInt(REFRESH_TOKEN_EXPIRY.replace('d', '')) || 7;
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET, {
    issuer: 'aerolink-auth-service',
    audience: 'aerolink-services',
  });
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  getRefreshTokenExpiry,
  verifyAccessToken,
};
