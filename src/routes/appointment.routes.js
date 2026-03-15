const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/auth.middleware');
const {
  book,
  getMyAppointments,
  getAllAppointments,
  updateAppointmentStatus,
  cancelAppointment,
  getSlotAvailability,
  getSlotDefinitions,
} = require('../controllers/appointment.controller');

router.get('/definitions', getSlotDefinitions);

router.use(authMiddleware);

router.post('/', book);
router.get('/', getMyAppointments);
router.get('/all', getAllAppointments);
router.get('/slots', getSlotAvailability);
router.patch('/:id/status', updateAppointmentStatus);
router.post('/:id/cancel', cancelAppointment);

module.exports = router;
