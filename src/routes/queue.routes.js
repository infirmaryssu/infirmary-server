const express = require('express');
const router = express.Router();

const { authMiddleware } = require('../middleware/auth.middleware');
const { getMyQueues, adminGetQueues, adminUpdateQueueStatus } = require('../controllers/queue.controller');

router.use(authMiddleware);

// Client: get own queues for today
router.get('/my', getMyQueues);

// Admin/Super admin
router.get('/', adminGetQueues);
router.patch('/:id/status', adminUpdateQueueStatus);

module.exports = router;

