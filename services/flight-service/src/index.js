// flight-service/src/index.js
const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
require('dotenv').config();

const flightRoutes = require('./routes/flights');

const app = express();
const PORT = process.env.PORT || 3001;

// ===== MIDDLEWARE =====
app.use(cors());
app.use(express.json());

// ===== SWAGGER SETUP =====
// Dynamic server URL — auto-detects from the request, so it works both
// locally (localhost:3001) and on AWS (51.21.156.116:3001)
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AeroLink Flight Service API',
      version: '1.0.0',
      description: 'Microservice for managing flights, schedules, and seat availability',
      contact: {
        name: 'AeroLink Team'
      }
    }
  },
  apis: ['./src/routes/*.js']
};
const swaggerDocs = swaggerJsdoc(swaggerOptions);

// Dynamic Swagger setup — uses the actual host you're accessing it from
app.use('/api-docs', swaggerUi.serve, (req, res, next) => {
  const dynamicSpec = {
    ...swaggerDocs,
    servers: [{ url: `${req.protocol}://${req.get('host')}` }]
  };
  swaggerUi.setup(dynamicSpec)(req, res, next);
});

// ===== Health Check (for monitoring - Task 7) =====
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'flight-service',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// ===== ROOT =====
app.get('/', (req, res) => {
  res.json({
    service: 'AeroLink Flight Service',
    version: '1.0.0',
    documentation: '/api-docs',
    health: '/health',
    endpoints: {
      flights: '/flights',
      flightById: '/flights/:id',
      flightSeats: '/flights/:id/seats',
      bookSeat: '/flights/:id/book-seat',
      releaseSeat: '/flights/:id/release-seat'
    }
  });
});

// ===== ROUTES =====
app.use('/flights', flightRoutes);

// ===== ERROR HANDLERS =====
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// ===== START SERVER =====
app.listen(PORT, () => {
  console.log('✈️  ===========================================');
  console.log(`✈️  Flight Service running on port ${PORT}`);
  console.log(`📚 API Docs: http://localhost:${PORT}/api-docs`);
  console.log(`❤️  Health:   http://localhost:${PORT}/health`);
  console.log('✈️  ===========================================');
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log('✈️  Flight Service running on port ' + PORT);
  });
}

module.exports = app;