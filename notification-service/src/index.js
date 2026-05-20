const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5004;

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Event consumer for notifications
const consumers = require('./consumers/eventConsumers');
consumers.startListening();

app.listen(PORT, () => {
  console.log(`Notification Service running on port ${PORT}`);
});
