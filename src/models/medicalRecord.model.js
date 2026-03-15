const { supabase } = require('../config/supabase');

const TABLE = 'medical_records';
const USERS_TABLE = 'users_auth';

function buildRecordRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    recordedBy: row.recorded_by,
    title: row.title,
    notes: row.notes,
    recordedAt: row.recorded_at,
    attachmentPath: row.attachment_path,
    attachmentMime: row.attachment_mime,
  };
}

async function createRecord({ userId, recordedBy, title, notes, attachmentPath, attachmentMime }) {
  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      user_id: userId,
      recorded_by: recordedBy,
      title,
      notes: notes || null,
      attachment_path: attachmentPath || null,
      attachment_mime: attachmentMime || null,
    })
    .select('*')
    .single();

  if (error) throw error;
  return buildRecordRow(data);
}

async function updateRecordAttachment(id, attachmentPath, attachmentMime) {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ attachment_path: attachmentPath, attachment_mime: attachmentMime })
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return buildRecordRow(data);
}

async function findRecordsByUserId(userId) {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('user_id', userId)
    .order('recorded_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(buildRecordRow);
}

async function listPatientsForRecords() {
  const excludeTypes = ['admin', 'super_admin'];
  let data;
  const { data: raw, error } = await supabase
    .from(USERS_TABLE)
    .select('id, first_name, middle_name, last_name, email, user_type')
    .not('user_type', 'in', `(${excludeTypes.join(',')})`)
    .order('first_name', { ascending: true });

  if (error) {
    const fallback = await supabase
      .from(USERS_TABLE)
      .select('id, first_name, middle_name, last_name, email, user_type')
      .order('first_name', { ascending: true });
    if (fallback.error) throw fallback.error;
    data = (fallback.data || []).filter((row) => !excludeTypes.includes(row.user_type));
  } else {
    data = raw || [];
  }
  return data.map((row) => ({
    id: row.id,
    name: [row.first_name, row.middle_name, row.last_name].filter(Boolean).join(' '),
    email: row.email,
  }));
}

module.exports = {
  createRecord,
  updateRecordAttachment,
  findRecordsByUserId,
  listPatientsForRecords,
};

