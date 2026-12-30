// auth-service/src/index.js
// Auth Service entry point

const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');

const app = express();
const PORT = process.env.PORT || 3004;

app.use(cors());
app.use(express.json());

// Swagger
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AeroLink Auth Service API',
      version: '1.0.0',
      description: 'Authentication and authorization microservice with JWT + RBAC',
    },
  },
  apis: ['./src/routes/*.js'],
};
const swaggerDocs = swaggerJsdoc(swaggerOptions);

// Dynamic Swagger — auto-detects host from request
app.use('/api-docs', swaggerUi.serve, (req, res, next) => {
  const dynamicSpec = {
    ...swaggerDocs,
    servers: [{ url: `${req.protocol}://${req.get('host')}${req.get('x-forwarded-prefix') || ''}` }],
  };
  swaggerUi.setup(dynamicSpec)(req, res, next);
});

// Health
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'auth-service',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

app.get('/', (req, res) => {
  res.json({
    service: 'AeroLink Auth Service',
    version: '1.0.0',
    documentation: '/api-docs',
    endpoints: {
      register: 'POST /auth/register',
      login: 'POST /auth/login',
      me: 'GET /auth/me (requires Bearer token)',
      users: 'GET /users (ADMIN only)',
    },
  });
});

app.use('/auth', authRoutes);
app.use('/users', userRoutes);

app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

if (require.main === module) {
  app.listen(PORT, () => {
    console.log('Auth Service running on port ' + PORT);
  });
}

module.exports = app;
