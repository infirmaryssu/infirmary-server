const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/auth.middleware');
const { uploadImage } = require('../middleware/upload.middleware');
const {
  getRecordPatients,
  getUserRecords,
  createUserRecord,
} = require('../controllers/medicalRecord.controller');

router.use(authMiddleware);

router.get('/patients', getRecordPatients);
router.get('/:userId/records', getUserRecords);
// Accept multiple images for the same medical record entry
router.post('/:userId/records', uploadImage.array('images', 10), createUserRecord);

module.exports = router;

