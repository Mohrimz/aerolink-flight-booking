// booking-service/src/db.js
// PostgreSQL connection pool

const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'aerolink_db',
  user: process.env.DB_USER || 'aerolink',
  password: process.env.DB_PASSWORD || 'aerolink_dev_password',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

pool.on('error', (err) => {
  console.error('Unexpected database pool error:', err);
});

pool
  .query('SELECT NOW()')
  .then((result) => {
    console.log('Connected to PostgreSQL at', result.rows[0].now);
  })
  .catch((err) => {
    console.error('Failed to connect to PostgreSQL:', err.message);
  });

module.exports = pool;
