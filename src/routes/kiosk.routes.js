const express = require('express');
const router = express.Router();

const { kioskCheckIn } = require('../controllers/kiosk.controller');

// Public kiosk endpoint (no auth token required)
router.post('/check-in', kioskCheckIn);

module.exports = router;

