// booking-service/src/index.js
// Entry point of the Booking Service microservice

const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
require('dotenv').config();

const bookingRoutes = require('./routes/bookings');
const baggageRoutes = require('./routes/baggage');

const app = express();
const PORT = process.env.PORT || 3002;

// Middleware
app.use(cors());
app.use(express.json());

// Swagger
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AeroLink Booking Service API',
      version: '1.0.0',
      description: 'Microservice for managing flight bookings with Saga pattern orchestration',
    },
    servers: [
      { url: `http://localhost:${PORT}`, description: 'Development server' }
    ]
  },
  apis: ['./src/routes/*.js']
};
const swaggerDocs = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocs));

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'booking-service',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    dependencies: {
      database: 'PostgreSQL',
      flightService: process.env.FLIGHT_SERVICE_URL,
      paymentService: process.env.PAYMENT_SERVICE_URL
    }
  });
});

// Root
app.get('/', (req, res) => {
  res.json({
    service: 'AeroLink Booking Service',
    version: '1.0.0',
    documentation: '/api-docs',
    health: '/health'
  });
});

// Circuit breaker stats endpoint (Task 5, 7)
const flightClient = require('./flightClient');
app.get('/circuit-stats', (req, res) => {
  res.json({
    service: 'booking-service',
    timestamp: new Date().toISOString(),
    circuitBreakers: flightClient.getStats()
  });
});

// Routes
app.use('/bookings', bookingRoutes);
app.use('/', baggageRoutes);  // Mounts /bookings/:id/baggage and /baggage/:tagId

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Start
app.listen(PORT, () => {
  console.log('📋 ===========================================');
  console.log(`📋 Booking Service running on port ${PORT}`);
  console.log(`📚 API Docs: http://localhost:${PORT}/api-docs`);
  console.log(`❤️  Health:   http://localhost:${PORT}/health`);
  console.log(`✈️  Flight Service: ${process.env.FLIGHT_SERVICE_URL || 'not configured'}`);
  console.log('📋 ===========================================');
});

module.exports = app;