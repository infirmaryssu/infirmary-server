const { supabase } = require('../config/supabase');

const TABLE = 'notifications';

function buildNotificationRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    title: row.title,
    message: row.message,
    appointmentId: row.appointment_id,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

async function create(payload) {
  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      user_id: payload.userId,
      type: payload.type,
      title: payload.title,
      message: payload.message,
      appointment_id: payload.appointmentId || null,
    })
    .select('*')
    .single();

  if (error) throw error;
  return buildNotificationRow(data);
}

async function findByUserId(userId, options = {}) {
  const { limit = 50 } = options;
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data || []).map(buildNotificationRow);
}

async function markAsRead(id, userId) {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw error;
  return data ? buildNotificationRow(data) : null;
}

async function markAllAsRead(userId) {
  const { error } = await supabase
    .from(TABLE)
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('read_at', null);

  if (error) throw error;
  return { ok: true };
}

async function countUnread(userId) {
  const { count, error } = await supabase
    .from(TABLE)
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null);

  if (error) throw error;
  return count || 0;
}

module.exports = {
  create,
  findByUserId,
  markAsRead,
  markAllAsRead,
  countUnread,
};
