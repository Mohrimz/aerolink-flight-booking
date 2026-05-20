// flight-service/src/index.js
// Entry point of the Flight Service microservice

const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
require('dotenv').config();

const flightRoutes = require('./routes/flights');

const app = express();
const PORT = process.env.PORT || 3001;

// ===== Middleware =====
app.use(cors());              // Allow frontend to call this API
app.use(express.json());      // Parse incoming JSON request bodies

// ===== Swagger Documentation Setup =====
// Auto-generates API docs from the JSDoc comments in route files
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
    },
    servers: [
      { url: `http://localhost:${PORT}`, description: 'Development server' }
    ]
  },
  apis: ['./src/routes/*.js']   // Swagger reads JSDoc comments from route files
};
const swaggerDocs = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocs));

// ===== Health Check (for monitoring - Task 7) =====
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'flight-service',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// ===== Root endpoint =====
app.get('/', (req, res) => {
  res.json({
    service: 'AeroLink Flight Service',
    version: '1.0.0',
    documentation: `/api-docs`,
    health: `/health`
  });
});

// ===== Routes =====
app.use('/flights', flightRoutes);

// ===== Error Handler =====
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

// ===== 404 Handler =====
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// ===== Start Server =====
app.listen(PORT, () => {
  console.log('✈️  ===========================================');
  console.log(`✈️  Flight Service running on port ${PORT}`);
  console.log(`📚 API Docs: http://localhost:${PORT}/api-docs`);
  console.log(`❤️  Health:   http://localhost:${PORT}/health`);
  console.log('✈️  ===========================================');
});

module.exports = app;