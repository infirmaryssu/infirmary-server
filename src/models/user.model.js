const bcrypt = require('bcryptjs');
const { supabase } = require('../config/supabase');

const TABLE = 'users_auth';

async function findUserByEmail(email) {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('email', email.toLowerCase())
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

async function createUser(payload) {
  const hashedPassword = await bcrypt.hash(payload.password, 10);

  const insertData = {
    user_type: payload.userType,
    first_name: payload.firstName,
    middle_name: payload.middleName || null,
    last_name: payload.lastName,
    email: payload.email.toLowerCase(),
    address: payload.address,
    phone: payload.phone,
    password_hash: hashedPassword,
  };

  const { data, error } = await supabase
    .from(TABLE)
    .insert(insertData)
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

async function updatePasswordById(userId, newPassword) {
  const hashedPassword = await bcrypt.hash(newPassword, 10);
  const { error } = await supabase
    .from(TABLE)
    .update({ password_hash: hashedPassword })
    .eq('id', userId);

  if (error) throw error;
  return true;
}

module.exports = {
  findUserByEmail,
  createUser,
  verifyPassword,
  updatePasswordById,
};

