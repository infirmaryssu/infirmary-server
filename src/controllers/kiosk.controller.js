const { findUserByStudentNumber, findUserByEmployeeNumber } = require('../models/user.model');
const { createQueueEntry, getManilaTodayKioskDates } = require('../models/queue.model');
const { create: createNotification } = require('../models/notification.model');
const { supabase } = require('../config/supabase');

function formatDateInTimeZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

async function findTodaysAppointmentByUserId(userId) {
  // Support timezone differences between kiosk users and server runtime.
  const now = new Date();
  const serverUtcDay = now.toISOString().slice(0, 10);
  const localDay = formatDateInTimeZone(now, Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  const manilaDay = formatDateInTimeZone(now, 'Asia/Manila');
  const candidateDays = Array.from(new Set([serverUtcDay, localDay, manilaDay].filter(Boolean)));

  const { data, error } = await supabase
    .from('appointments')
    .select('*')
    .eq('user_id', userId)
    .in('appointment_date', candidateDays)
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
          const checkInMatch = value.match(/[?&]checkIn=([^&\s#]+)/i);
          if (checkInMatch?.[1]) {
            let decoded = checkInMatch[1];
            try {
              decoded = decodeURIComponent(decoded);
            } catch {
              // keep as-is
            }
            const fromParam = extractId(decoded);
            if (fromParam) return fromParam;
          }
          // Support scanners that return plain IDs instead of JSON.
          const studentMatch = value.match(/\b(?:NS-\d+|\d{2}-\d+)\b/i);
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

    const normalizedId = String(idValue).trim().toUpperCase();
    let user = null;

    if (normalizedId.startsWith('EM-')) {
      // Employee IDs must be checked against employee_number first.
      user = await findUserByEmployeeNumber(normalizedId);
      // Defensive fallback in case of old/migrated data.
      if (!user) user = await findUserByStudentNumber(normalizedId);
    } else if (normalizedId.startsWith('NS-') || normalizedId.includes('-')) {
      // Student IDs are usually NS-xxxxx or legacy hyphenated formats.
      user = await findUserByStudentNumber(normalizedId);
      // Defensive fallback for wrongly encoded IDs in some QR/manual inputs.
      if (!user) user = await findUserByEmployeeNumber(normalizedId);
    } else {
      // Unknown prefix: try both so manual input can still resolve.
      user = await findUserByStudentNumber(normalizedId);
      if (!user) user = await findUserByEmployeeNumber(normalizedId);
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
          college: user.college || null,
          program: user.program || null,
        },
      });
    }

    const queue = await createQueueEntry(user.id, appointment.id);
    const { checkInDate, checkInDateDisplay } = getManilaTodayKioskDates();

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
      checkInDate,
      checkInDateDisplay,
      user: {
        name: [user.first_name, user.last_name].filter(Boolean).join(' '),
        studentNumber: user.student_number,
        employeeNumber: user.employee_number,
        college: user.college || null,
        program: user.program || null,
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

