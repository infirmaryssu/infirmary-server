const { supabase } = require('../config/supabase');

const TABLE = 'admin_activity_logs';

function buildLogRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    adminUserId: row.admin_user_id,
    adminUserName: row.admin_user_name,
    actionType: row.action_type,
    message: row.message,
    changedData: row.changed_data,
    targetType: row.target_type,
    targetId: row.target_id,
    createdAt: row.created_at,
  };
}

async function create(payload) {
  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      admin_user_id: payload.adminUserId || null,
      admin_user_name: payload.adminUserName,
      action_type: payload.actionType,
      message: payload.message,
      changed_data: payload.changedData || null,
      target_type: payload.targetType || null,
      target_id: payload.targetId != null ? String(payload.targetId) : null,
    })
    .select('*')
    .single();

  if (error) throw error;
  return buildLogRow(data);
}

async function findAll(options = {}) {
  const { limit = 200, offset = 0, actionType, fromDate, toDate } = options;
  let q = supabase
    .from(TABLE)
    .select('*')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (actionType && actionType !== 'all') {
    q = q.eq('action_type', actionType);
  }
  if (fromDate) {
    q = q.gte('created_at', new Date(fromDate).toISOString());
  }
  if (toDate) {
    const end = new Date(toDate);
    end.setHours(23, 59, 59, 999);
    q = q.lte('created_at', end.toISOString());
  }

  const { data, error } = await q;
  if (error) throw error;
  return (data || []).map(buildLogRow);
}

module.exports = {
  create,
  findAll,
};
