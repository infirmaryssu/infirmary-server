const { supabase } = require('../config/supabase');

const TABLE = 'queues';
const MANILA_TZ = 'Asia/Manila';

/** Start/end of "today" in Manila as UTC instants (for created_at filters). */
function getManilaDayBoundsUtcIso() {
  const now = new Date();
  const ymd = new Intl.DateTimeFormat('en-CA', {
    timeZone: MANILA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const start = new Date(`${ymd}T00:00:00+08:00`);
  const end = new Date(`${ymd}T23:59:59.999+08:00`);
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    ymd,
  };
}

/** e.g. "March, 30, 2026" (Manila calendar date) for kiosk receipts. */
function formatKioskReceiptDate(ymd) {
  const instant = new Date(`${ymd}T12:00:00+08:00`);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: MANILA_TZ,
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).formatToParts(instant);
  const month = parts.find((p) => p.type === 'month')?.value || '';
  const day = parts.find((p) => p.type === 'day')?.value || '';
  const year = parts.find((p) => p.type === 'year')?.value || '';
  return `${month}, ${day}, ${year}`;
}

/** Human-readable calendar date in Manila (for kiosk receipts). */
function getManilaTodayKioskDates() {
  const { ymd } = getManilaDayBoundsUtcIso();
  return { checkInDate: ymd, checkInDateDisplay: formatKioskReceiptDate(ymd) };
}

async function createQueueEntry(userId, appointmentId = null) {
  const { startIso, endIso } = getManilaDayBoundsUtcIso();

  // Prevent double queueing for the same user on the same calendar day (Manila)
  const { data: existing, error: existingErr } = await supabase
    .from(TABLE)
    .select('*')
    .eq('user_id', userId)
    .gte('created_at', startIso)
    .lte('created_at', endIso)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingErr) throw existingErr;
  if (existing) return existing;

  // Queue numbers reset each Manila day: Q-001, Q-002, ... for today only
  const { data: todayQueues, error: tqErr } = await supabase
    .from(TABLE)
    .select('queue_number')
    .gte('created_at', startIso)
    .lte('created_at', endIso);

  if (tqErr) throw tqErr;

  let maxNum = 0;
  for (const row of todayQueues || []) {
    if (row.queue_number?.startsWith('Q-')) {
      const parsed = parseInt(row.queue_number.slice(2), 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) maxNum = parsed;
    }
  }
  const nextNumber = maxNum + 1;

  const newQueue = `Q-${String(nextNumber).padStart(3, '0')}`;

  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      user_id: userId,
      queue_number: newQueue,
      appointment_id: appointmentId,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

async function listQueues({ status, date } = {}) {
  let query = supabase.from(TABLE).select('*').order('created_at', { ascending: true });

  if (status && status !== 'All') {
    query = query.eq('status', status);
  }

  if (date) {
    const start = `${date}T00:00:00`;
    const end = `${date}T23:59:59.999999`;
    query = query.gte('created_at', start).lte('created_at', end);
  }

  const { data, error } = await query;
  if (error) throw error;
  const queues = data || [];
  if (!queues.length) return [];

  const userIds = [...new Set(queues.map((q) => q.user_id).filter(Boolean))];
  const appointmentIds = [...new Set(queues.map((q) => q.appointment_id).filter(Boolean))];

  const [{ data: users, error: usersErr }, { data: appointments, error: apptErr }] =
    await Promise.all([
      supabase
        .from('users_auth')
        .select('id, first_name, last_name, student_number, employee_number')
        .in('id', userIds),
      supabase
        .from('appointments')
        .select(
          'id, appointment_code, appointment_date, time_slot, service, subcategory, status'
        )
        .in('id', appointmentIds),
    ]);

  if (usersErr) throw usersErr;
  if (apptErr) throw apptErr;

  const userMap = new Map((users || []).map((u) => [u.id, u]));
  const apptMap = new Map((appointments || []).map((a) => [a.id, a]));

  return queues.map((q) => {
    const user = userMap.get(q.user_id) || null;
    const appt = q.appointment_id ? apptMap.get(q.appointment_id) : null;
    return {
      id: q.id,
      queueNumber: q.queue_number,
      status: q.status,
      createdAt: q.created_at,
      user: user
        ? {
            name: [user.first_name, user.last_name].filter(Boolean).join(' '),
            studentNumber: user.student_number,
            employeeNumber: user.employee_number,
          }
        : null,
      appointment: appt
        ? {
            id: appt.id,
            code: appt.appointment_code,
            date: appt.appointment_date,
            time: appt.time_slot,
            service: appt.service,
            subcategory: appt.subcategory,
            status: appt.status,
          }
        : null,
    };
  });
}

async function updateQueueStatus(id, status) {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ status })
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

module.exports = {
  createQueueEntry,
  listQueues,
  updateQueueStatus,
  getManilaDayBoundsUtcIso,
  getManilaTodayKioskDates,
};

