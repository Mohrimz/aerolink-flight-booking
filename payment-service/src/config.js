module.exports = {
  PORT: process.env.PORT || 5002,
  DATABASE_URL: process.env.DATABASE_URL || 'sqlite:///payment.db',
  NODE_ENV: process.env.NODE_ENV || 'development',
  BOOKING_SERVICE_URL: process.env.BOOKING_SERVICE_URL || 'http://localhost:5001'
};
