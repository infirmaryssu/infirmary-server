const { supabase } = require('../config/supabase');

const TABLE = 'appointments';

function buildAppointmentRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    appointmentCode: row.appointment_code,
    patientName: row.patient_name,
    service: row.service,
    subcategory: row.subcategory,
    purpose: row.purpose,
    date: row.appointment_date,
    time: row.time_slot,
    notes: row.notes,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function createAppointment(payload) {
  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      user_id: payload.userId,
      slot_definition_id: payload.slotDefinitionId,
      appointment_code: payload.appointmentCode,
      patient_name: payload.patientName,
      service: payload.service,
      subcategory: payload.subcategory,
      purpose: payload.purpose,
      appointment_date: payload.date,
      time_slot: payload.time,
      notes: payload.notes || null,
      status: payload.status || 'Ongoing',
    })
    .select('*')
    .single();

  if (error) throw error;
  return buildAppointmentRow(data);
}

async function findById(id) {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data ? buildAppointmentRow(data) : null;
}

async function findByUserId(userId) {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(buildAppointmentRow);
}

async function findAll() {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(buildAppointmentRow);
}

async function updateStatus(id, status) {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ status })
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return buildAppointmentRow(data);
}

// Auto-cancel all "Ongoing" appointments whose appointment_date is before the given date
async function cancelLapsedOngoingAppointments(cutoffDate) {
  const { error } = await supabase
    .from(TABLE)
    .update({ status: 'Cancelled' })
    .lt('appointment_date', cutoffDate)
    .eq('status', 'Ongoing');

  if (error) throw error;
}

async function countByDateAndSlot(date, timeSlot) {
  const { count, error } = await supabase
    .from(TABLE)
    .select('*', { count: 'exact', head: true })
    .eq('appointment_date', date)
    .eq('time_slot', timeSlot)
    .neq('status', 'Cancelled');

  if (error) throw error;
  return count || 0;
}

async function countByUserAndDate(userId, date) {
  const { count, error } = await supabase
    .from(TABLE)
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('appointment_date', date)
    .neq('status', 'Cancelled');

  if (error) throw error;
  return count || 0;
}

module.exports = {
  createAppointment,
  findById,
  findByUserId,
  findAll,
  updateStatus,
  countByDateAndSlot,
  countByUserAndDate,
  cancelLapsedOngoingAppointments,
};
