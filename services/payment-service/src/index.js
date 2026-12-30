// payment-service/src/index.js
const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
require('dotenv').config();

const paymentRoutes = require('./routes/payments');

const app = express();
const PORT = process.env.PORT || 3003;

app.use(cors());
app.use(express.json());

const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AeroLink Payment Service API',
      version: '1.0.0',
      description: 'Payment processing with idempotency, refunds and PCI-DSS-style card data minimisation',
    },
  },
  apis: ['./src/routes/*.js'],
};
const swaggerDocs = swaggerJsdoc(swaggerOptions);

// Dynamic Swagger — auto-detects server URL from request
app.use('/api-docs', swaggerUi.serve, (req, res, next) => {
  const dynamicSpec = {
    ...swaggerDocs,
    servers: [{ url: `${req.protocol}://${req.get('host')}${req.get('x-forwarded-prefix') || ''}` }],
  };
  swaggerUi.setup(dynamicSpec)(req, res, next);
});

app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'payment-service',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

app.get('/', (req, res) => {
  res.json({
    service: 'AeroLink Payment Service',
    version: '1.0.0',
    documentation: '/api-docs',
    testCards: {
      success: '4242 4242 4242 4242',
      declined: '4000 0000 0000 0002',
    },
  });
});

app.use('/payments', paymentRoutes);

app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

if (require.main === module) {
  app.listen(PORT, () => {
    console.log('Payment Service running on port ' + PORT);
  });
}

module.exports = app;
