module.exports = {
  PORT: process.env.PORT || 5001,
  DATABASE_URL: process.env.DATABASE_URL || 'sqlite:///booking.db',
  NODE_ENV: process.env.NODE_ENV || 'development',
  FLIGHT_SERVICE_URL: process.env.FLIGHT_SERVICE_URL || 'http://localhost:5000'
};
