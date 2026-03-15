const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/auth.middleware');
const { uploadImage } = require('../middleware/upload.middleware');
const {
  getPatients,
  getUserLogs,
  createUserLog,
} = require('../controllers/consultation.controller');

router.use(authMiddleware);

router.get('/patients', getPatients);
router.get('/:userId/logs', getUserLogs);
router.post('/:userId/logs', uploadImage.single('image'), createUserLog);

module.exports = router;

