const { listQueues, updateQueueStatus } = require('../models/queue.model');
const { isAdmin } = require('../utils/activityLogger');

const VALID_STATUSES = ['Waiting', 'Serving', 'Completed', 'Skipped'];

async function getMyQueues(req, res) {
  try {
    const userId = req.user.id;
    const today = new Date().toISOString().slice(0, 10); // yyyy-MM-dd
    const { supabase } = require('../config/supabase');

    const { data, error } = await supabase
      .from('queues')
      .select('id, queue_number, status, appointment_id, created_at')
      .eq('user_id', userId)
      .gte('created_at', `${today}T00:00:00`)
      .lte('created_at', `${today}T23:59:59.999999`)
      .order('created_at', { ascending: true });

    if (error) throw error;

    const rows = data || [];
    return res.json(
      rows.map((q) => ({
        id: q.id,
        queueNumber: q.queue_number,
        status: q.status,
        appointmentId: q.appointment_id,
        createdAt: q.created_at,
      }))
    );
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Get my queues error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function adminGetQueues(req, res) {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ message: 'Admin access required.' });
    }

    const { status, date } = req.query;
    const queues = await listQueues({ status, date });
    return res.json(queues);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Get queues error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function adminUpdateQueueStatus(req, res) {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ message: 'Admin access required.' });
    }
    const { id } = req.params;
    const { status } = req.body || {};

    if (!status || !VALID_STATUSES.includes(status)) {
      return res
        .status(400)
        .json({ message: 'Invalid status. Must be Waiting, Serving, Completed, or Skipped.' });
    }

    const updated = await updateQueueStatus(id, status);
    return res.json(updated);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Update queue status error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

module.exports = {
  getMyQueues,
  adminGetQueues,
  adminUpdateQueueStatus,
};

