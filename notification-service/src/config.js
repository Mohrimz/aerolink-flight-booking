module.exports = {
  PORT: process.env.PORT || 5004,
  NODE_ENV: process.env.NODE_ENV || 'development',
  RABBITMQ_URL: process.env.RABBITMQ_URL || 'amqp://localhost'
};
