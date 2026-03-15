const { supabase } = require('../config/supabase');

const TABLE = 'slot_definitions';

async function findAll() {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error) throw error;
  return data || [];
}

async function findByTimeSlot(timeSlot) {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('time_slot', timeSlot)
    .eq('is_active', true)
    .maybeSingle();

  if (error) throw error;
  return data;
}

async function findById(id) {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data;
}

module.exports = {
  findAll,
  findByTimeSlot,
  findById,
};
