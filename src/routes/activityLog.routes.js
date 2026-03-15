const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/auth.middleware');
const { getActivityLogs } = require('../controllers/activityLog.controller');

router.use(authMiddleware);
router.get('/', getActivityLogs);

module.exports = router;
