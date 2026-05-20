const express = require('express');
const router = express.Router();
const paymentService = require('../services/paymentService');

router.post('/', (req, res) => {
  try {
    const payment = paymentService.processPayment(req.body);
    res.status(201).json(payment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const payment = paymentService.getPaymentById(req.params.id);
    res.json(payment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
