module.exports = {
  PORT: process.env.PORT || 5000,
  DATABASE_URL: process.env.DATABASE_URL || 'sqlite:///flight.db',
  NODE_ENV: process.env.NODE_ENV || 'development'
};
