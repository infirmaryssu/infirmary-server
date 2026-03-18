const { supabase } = require('../config/supabase');

const TABLE = 'medical_records';
const ATTACHMENTS_TABLE = 'medical_record_attachments';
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
    attachments: row.attachments || [],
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

function buildAttachmentRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    recordId: row.record_id,
    attachmentPath: row.attachment_path,
    attachmentMime: row.attachment_mime,
    originalName: row.original_name || null,
  };
}

async function insertRecordAttachments(recordId, attachments = []) {
  if (!attachments.length) return [];

  const insertRows = attachments.map((a) => ({
    record_id: recordId,
    attachment_path: a.attachmentPath,
    attachment_mime: a.attachmentMime,
    original_name: a.originalName || null,
  }));

  const { data, error } = await supabase
    .from(ATTACHMENTS_TABLE)
    .insert(insertRows)
    .select('*');

  if (error) throw error;
  return (data || []).map(buildAttachmentRow);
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

  const records = data || [];
  if (!records.length) return [];

  const recordIds = records.map((r) => r.id);
  const attachmentsByRecord = new Map();

  // Multi-image support (new attachments table). If the table doesn't exist yet,
  // gracefully fallback to legacy `medical_records.attachment_path`.
  try {
    const { data: rawAttachments, error: attErr } = await supabase
      .from(ATTACHMENTS_TABLE)
      .select('id, record_id, attachment_path, attachment_mime, original_name')
      .in('record_id', recordIds);

    if (!attErr && Array.isArray(rawAttachments)) {
      (rawAttachments || []).forEach((att) => {
        const built = buildAttachmentRow(att);
        if (!built) return;
        const list = attachmentsByRecord.get(built.recordId) || [];
        list.push(built);
        attachmentsByRecord.set(built.recordId, list);
      });
    }
  } catch (e) {
    // Ignore missing-table errors; fallback uses legacy columns.
  }

  return records.map((row) => {
    const legacyAttachmentPath = row.attachment_path || null;
    const legacyAttachmentMime = row.attachment_mime || null;

    const fromTable = attachmentsByRecord.get(row.id) || [];
    const fallback = legacyAttachmentPath
      ? [
          {
            id: null,
            recordId: row.id,
            attachmentPath: legacyAttachmentPath,
            attachmentMime: legacyAttachmentMime,
            originalName: null,
          },
        ]
      : [];

    const attachments = fromTable.length ? fromTable : fallback;
    const primary = attachments[0] || {};

    return {
      ...buildRecordRow(row),
      attachmentPath: primary.attachmentPath ?? row.attachment_path ?? null,
      attachmentMime: primary.attachmentMime ?? row.attachment_mime ?? null,
      attachments,
    };
  });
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
  insertRecordAttachments,
  updateRecordAttachment,
  findRecordsByUserId,
  listPatientsForRecords,
};

