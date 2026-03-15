const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/auth.middleware');
const { createAdminUser } = require('../controllers/admin.controller');

router.use(authMiddleware);
router.post('/users', createAdminUser);

module.exports = router;
