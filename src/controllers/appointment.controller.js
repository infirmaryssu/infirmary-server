const { generateCode } = require('../utils/generateCode');
const {
  createAppointment,
  findById,
  findByUserId,
  findAll,
  updateStatus,
  countByDateAndSlot,
  countByUserAndDate,
  cancelLapsedOngoingAppointments,
} = require('../models/appointment.model');
const { findByTimeSlot } = require('../models/slotDefinition.model');
const { create: createNotification } = require('../models/notification.model');
const { logAdminActivity, isAdmin } = require('../utils/activityLogger');

const VALID_SERVICES = ['Dental', 'Medical', 'Nutrition'];
const VALID_STATUSES = ['Ongoing', 'Success', 'Cancelled'];

async function book(req, res) {
  try {
    const userId = req.user.id;
    const { patientName, service, subcategory, purpose, date, time, notes } = req.body;

    if (!patientName || !service || !subcategory || !purpose || !date || !time) {
      return res.status(400).json({ message: 'Missing required fields: patientName, service, subcategory, purpose, date, time.' });
    }

    if (!VALID_SERVICES.includes(service)) {
      return res.status(400).json({ message: 'Invalid service. Must be Dental, Medical, or Nutrition.' });
    }

    const existingForDay = await countByUserAndDate(userId, date);
    if (existingForDay > 0) {
      return res.status(409).json({
        message: 'You already have an appointment booked on this date. Please choose another day or cancel your existing appointment first.',
      });
    }

    const slotDef = await findByTimeSlot(time);
    if (!slotDef) {
      return res.status(400).json({ message: 'Invalid time slot. Please select a valid slot.' });
    }

    const count = await countByDateAndSlot(date, time);
    const maxCapacity = slotDef.max_capacity ?? 50;
    if (count >= maxCapacity) {
      return res.status(409).json({ message: 'This time slot is fully booked. Please choose another.' });
    }

    const appointmentCode = generateCode(service);

    const appointment = await createAppointment({
      userId,
      slotDefinitionId: slotDef.id,
      appointmentCode,
      patientName,
      service,
      subcategory,
      purpose,
      date,
      time,
      notes,
      status: 'Ongoing',
    });

    await createNotification({
      userId,
      type: 'booking_success',
      title: 'Appointment Booked',
      message: `Your ${service} appointment (${appointmentCode}) for ${date} at ${time} has been confirmed.`,
      appointmentId: appointment.id,
    }).catch((err) => console.error('Notification create error:', err));

    return res.status(201).json(appointment);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Book appointment error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function getMyAppointments(req, res) {
  try {
    const userId = req.user.id;
    // Cancel any of this user's ongoing appointments that are already past
    const todayStr = new Date().toISOString().slice(0, 10); // yyyy-MM-dd
    await cancelLapsedOngoingAppointments(todayStr);
    const appointments = await findByUserId(userId);
    return res.json(appointments);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Get appointments error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function getAllAppointments(req, res) {
  try {
    // System-wide cleanup: cancel all ongoing appointments whose date has lapsed
    const todayStr = new Date().toISOString().slice(0, 10); // yyyy-MM-dd
    await cancelLapsedOngoingAppointments(todayStr);
    const appointments = await findAll();
    return res.json(appointments);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Get all appointments error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function updateAppointmentStatus(req, res) {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ message: 'Admin access required to update appointment status.' });
    }
    const { id } = req.params;
    const { status } = req.body;

    if (!status || !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status. Must be Ongoing, Success, or Cancelled.' });
    }

    const appointment = await findById(id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found.' });
    }

    const previousStatus = appointment.status;
    const updated = await updateStatus(id, status);
    await createNotification({
      userId: String(appointment.userId),
      type: 'status_updated',
      title: 'Appointment status updated',
      message: `Your appointment ${appointment.appointmentCode} is now ${status}.`,
      appointmentId: id,
    }).catch((err) => {
      // eslint-disable-next-line no-console
      console.error('Notification create error (patient may not see status change notification):', err?.message || err);
    });

    await logAdminActivity({
      user: req.user,
      actionType: 'appointment_status',
      message: `Appointment ${appointment.appointmentCode} status changed from ${previousStatus} to ${status}`,
      changedData: { appointmentId: id, appointmentCode: appointment.appointmentCode, from: previousStatus, to: status, patientUserId: appointment.userId },
      targetType: 'appointment',
      targetId: id,
    });

    return res.json(updated);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Update status error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function cancelAppointment(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const appointment = await findById(id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found.' });
    }

    if (appointment.userId !== userId) {
      return res.status(403).json({ message: 'You can only cancel your own appointments.' });
    }

    const updated = await updateStatus(id, 'Cancelled');
    await createNotification({
      userId: appointment.userId,
      type: 'cancelled',
      title: 'Appointment cancelled',
      message: `Your appointment ${appointment.appointmentCode} has been cancelled.`,
      appointmentId: id,
    }).catch((err) => console.error('Notification create error:', err));
    return res.json(updated);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Cancel appointment error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function getSlotAvailability(req, res) {
  try {
    const { date, timeSlot } = req.query;

    if (!date) {
      return res.status(400).json({ message: 'date query param is required.' });
    }

    // Single slot: return remaining for one timeSlot
    if (timeSlot) {
      const slotDef = await findByTimeSlot(timeSlot);
      const maxCapacity = slotDef?.max_capacity ?? 50;
      if (!slotDef) {
        return res.json({ remaining: 0, total: 0, timeSlot });
      }
      const count = await countByDateAndSlot(date, timeSlot);
      return res.json({
        remaining: Math.max(0, maxCapacity - count),
        total: maxCapacity,
        timeSlot,
      });
    }

    // All slots for date: return each slot definition with remaining count (for book appointment schedule)
    const { findAll } = require('../models/slotDefinition.model');
    const slotDefs = await findAll();
    const slotsWithRemaining = await Promise.all(
      slotDefs.map(async (sd) => {
        const count = await countByDateAndSlot(date, sd.time_slot);
        const remaining = Math.max(0, (sd.max_capacity ?? 50) - count);
        return {
          timeSlot: sd.time_slot,
          maxCapacity: sd.max_capacity ?? 50,
          remaining,
        };
      })
    );
    return res.json({ date, slots: slotsWithRemaining });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Slot availability error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function getSlotDefinitions(req, res) {
  try {
    const { findAll } = require('../models/slotDefinition.model');
    const slots = await findAll();
    return res.json(slots);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Get slot definitions error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

module.exports = {
  book,
  getMyAppointments,
  getAllAppointments,
  updateAppointmentStatus,
  cancelAppointment,
  getSlotAvailability,
  getSlotDefinitions,
};
