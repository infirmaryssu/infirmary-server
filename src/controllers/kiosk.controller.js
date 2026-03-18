const { findUserByStudentNumber, findUserByEmployeeNumber } = require('../models/user.model');
const { createQueueEntry } = require('../models/queue.model');
const { create: createNotification } = require('../models/notification.model');
const { supabase } = require('../config/supabase');

async function findTodaysAppointmentByUserId(userId) {
  const today = new Date().toISOString().slice(0, 10); // yyyy-MM-dd
  const { data, error } = await supabase
    .from('appointments')
    .select('*')
    .eq('user_id', userId)
    .eq('appointment_date', today)
    .neq('status', 'Cancelled')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

async function kioskCheckIn(req, res) {
  try {
    const { mode } = req.body || {};
    let idValue = null;

    if (mode === 'qr') {
      const { payload } = req.body || {};
      if (!payload) {
        return res.status(400).json({ message: 'Missing QR payload.' });
      }

      const extractId = (value) => {
        if (!value) return null;

        if (typeof value === 'string') {
          // Support scanners that return plain IDs instead of JSON.
          const studentMatch = value.match(/\bNS-\d+\b/i);
          const employeeMatch = value.match(/\bEM-\d+\b/i);
          return studentMatch?.[0]?.toUpperCase() || employeeMatch?.[0]?.toUpperCase() || null;
        }

        if (typeof value === 'object') {
          const student = value.studentNumber || value.student_number || null;
          const employee = value.employeeNumber || value.employee_number || null;
          if (typeof student === 'string' && student) return student.toUpperCase();
          if (typeof employee === 'string' && employee) return employee.toUpperCase();
          return null;
        }

        return null;
      };

      let decoded = null;
      if (typeof payload === 'object') {
        decoded = payload;
      } else {
        const payloadStr = String(payload).trim();
        try {
          decoded = JSON.parse(payloadStr);
        } catch {
          // Keep decoded as null; we'll fall back to regex extraction below.
        }

        // Some scanners may double-escape; try parsing again if the whole string is quoted.
        if (!decoded && payloadStr.startsWith('"') && payloadStr.endsWith('"')) {
          try {
            decoded = JSON.parse(payloadStr.slice(1, -1));
          } catch {
            // ignore
          }
        }

        idValue = extractId(decoded) || extractId(payloadStr);
      }

      if (!idValue) {
        idValue = extractId(decoded) || extractId(payload);
      }

      if (!idValue) {
        return res.status(400).json({ message: 'Invalid QR payload.' });
      }
    } else if (mode === 'id') {
      idValue = (req.body && req.body.id) || null;
    } else {
      return res.status(400).json({ message: 'Invalid mode. Use "qr" or "id".' });
    }

    if (!idValue) {
      return res.status(400).json({ message: 'ID is required.' });
    }

    let user = null;
    if (idValue.startsWith('NS-') || idValue.includes('-')) {
      user = await findUserByStudentNumber(idValue);
    } else if (idValue.startsWith('EM-')) {
      user = await findUserByEmployeeNumber(idValue);
    }

    if (!user) {
      return res.status(404).json({ message: 'No user found for this ID.' });
    }

    const appointment = await findTodaysAppointmentByUserId(user.id);

    if (!appointment) {
      return res.status(404).json({
        code: 'NO_APPOINTMENT_TODAY',
        message: 'No appointment found for today. Please proceed to the infirmary desk.',
        user: {
          name: [user.first_name, user.last_name].filter(Boolean).join(' '),
          studentNumber: user.student_number,
          employeeNumber: user.employee_number,
        },
      });
    }

    const queue = await createQueueEntry(user.id, appointment.id);

    // Fire-and-forget notification so user sees a "queue created" alert in their portal
    createNotification({
      userId: String(user.id),
      type: 'queue_created',
      title: 'You are now in the infirmary queue',
      message: `Your ticket ${appointment.appointment_code} is now queued as ${queue.queue_number}.`,
      appointmentId: appointment.id,
    }).catch((err) => {
      // eslint-disable-next-line no-console
      console.error('Notification create error (queue):', err?.message || err);
    });

    return res.json({
      queueNumber: queue.queue_number,
      user: {
        name: [user.first_name, user.last_name].filter(Boolean).join(' '),
        studentNumber: user.student_number,
        employeeNumber: user.employee_number,
      },
      appointment: {
        code: appointment.appointment_code,
        date: appointment.appointment_date,
        time: appointment.time_slot,
        service: appointment.service,
        subcategory: appointment.subcategory,
        status: appointment.status,
      },
      hasAppointmentToday: true,
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Kiosk check-in error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

module.exports = {
  kioskCheckIn,
};

