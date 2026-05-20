const express = require('express');
const cors = require('cors');
require('dotenv').config();
const paymentRoutes = require('./routes/payments');

const app = express();
const PORT = process.env.PORT || 5002;

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/payments', paymentRoutes);

app.listen(PORT, () => {
  console.log(`Payment Service running on port ${PORT}`);
});
