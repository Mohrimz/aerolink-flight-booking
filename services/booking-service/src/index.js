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

// ===== SWAGGER SETUP =====
// Dynamic server URL: detected from the incoming request so the docs work
// both locally and behind the load balancer
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AeroLink Booking Service API',
      version: '1.0.0',
      description: 'Microservice for managing flight bookings with Saga pattern orchestration',
    },
  },
  apis: ['./src/routes/*.js'],
};
const swaggerDocs = swaggerJsdoc(swaggerOptions);

// Dynamic Swagger setup — auto-detects host from incoming request
app.use('/api-docs', swaggerUi.serve, (req, res, next) => {
  const dynamicSpec = {
    ...swaggerDocs,
    servers: [{ url: `${req.protocol}://${req.get('host')}${req.get('x-forwarded-prefix') || ''}` }],
  };
  swaggerUi.setup(dynamicSpec)(req, res, next);
});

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
      paymentService: process.env.PAYMENT_SERVICE_URL,
    },
  });
});

// Root
app.get('/', (req, res) => {
  res.json({
    service: 'AeroLink Booking Service',
    version: '1.0.0',
    documentation: '/api-docs',
    health: '/health',
  });
});

// Circuit breaker statistics (monitoring)
const flightClient = require('./flightClient');
app.get('/circuit-stats', (req, res) => {
  res.json({
    service: 'booking-service',
    timestamp: new Date().toISOString(),
    circuitBreakers: flightClient.getStats(),
  });
});

// Routes
app.use('/bookings', bookingRoutes);
app.use('/', baggageRoutes); // Mounts /bookings/:id/baggage and /baggage/:tagId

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
if (require.main === module) {
  app.listen(PORT, () => {
    console.log('Booking Service running on port ' + PORT);
    console.log(`Flight Service: ${process.env.FLIGHT_SERVICE_URL || 'not configured'}`);
  });
}

module.exports = app;
