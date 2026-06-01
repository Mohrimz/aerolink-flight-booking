// flight-service/src/db.js
// PostgreSQL database connection with connection pooling

const { Pool } = require('pg');
require('dotenv').config();

// Connection pool — manages multiple connections efficiently
// This is important for Task 5 (Fault Tolerance) and Task 6 (Performance)
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'aerolink_db',
  user: process.env.DB_USER || 'aerolink',
  password: process.env.DB_PASSWORD || 'aerolink_dev_password',
  max: 20,                    // Max number of connections
  idleTimeoutMillis: 30000,   // Close idle connections after 30s
  connectionTimeoutMillis: 5000, // Fail fast if can't connect
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

// Log connection errors
pool.on('error', (err) => {
  console.error('💀 Unexpected database pool error:', err);
});

// Test the connection on startup
pool.query('SELECT NOW()')
  .then(result => {
    console.log('✅ Connected to PostgreSQL at', result.rows[0].now);
  })
  .catch(err => {
    console.error('❌ Failed to connect to PostgreSQL:', err.message);
  });

module.exports = pool;