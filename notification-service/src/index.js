// notification-service/src/index.js
// Notification Service — listens to events + minimal REST API

const express = require('express');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
require('dotenv').config();

const notificationRoutes = require('./routes/notifications');
const { startConsumers, isHealthy } = require('./consumers/eventConsumers');

const app = express();
const PORT = process.env.PORT || 3005;

app.use(express.json());

const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AeroLink Notification Service API',
      version: '1.0.0',
      description: 'Event-driven notification service. Listens to RabbitMQ events and sends emails/SMS.',
    },
    servers: [{ url: `http://localhost:${PORT}` }]
  },
  apis: ['./src/routes/*.js']
};
const swaggerDocs = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocs));

app.get('/health', (req, res) => {
  res.json({
    status: isHealthy() ? 'OK' : 'DEGRADED',
    service: 'notification-service',
    timestamp: new Date().toISOString(),
    rabbitmq: isHealthy() ? 'connected' : 'disconnected',
    uptime: process.uptime()
  });
});

app.get('/', (req, res) => {
  res.json({
    service: 'AeroLink Notification Service',
    version: '1.0.0',
    documentation: '/api-docs',
    subscribedEvents: [
      'booking.created', 'booking.cancelled',
      'payment.successful', 'payment.failed',
      'flight.updated', 'flight.cancelled', 'seat.booked'
    ]
  });
});

app.use('/notifications', notificationRoutes);

app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// Start HTTP server
app.listen(PORT, () => {
  console.log('📧 ===========================================');
  console.log(`📧 Notification Service running on port ${PORT}`);
  console.log(`📚 API Docs: http://localhost:${PORT}/api-docs`);
  console.log(`❤️  Health:   http://localhost:${PORT}/health`);
  console.log('📧 ===========================================');
});

// Start RabbitMQ consumers (with retry on failure)
startConsumers().catch(err => {
  console.error('💀 Failed to start event consumers:', err.message);
});

module.exports = app;