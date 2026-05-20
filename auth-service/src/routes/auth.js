const express = require('express');
const router = express.Router();
const authService = require('../services/authService');

router.post('/login', (req, res) => {
  try {
    const token = authService.login(req.body);
    res.json({ token });
  } catch (err) {
    res.status(401).json({ error: err.message });
  }
});

router.post('/verify', (req, res) => {
  try {
    const verified = authService.verifyToken(req.body.token);
    res.json({ verified });
  } catch (err) {
    res.status(401).json({ error: err.message });
  }
});

module.exports = router;
