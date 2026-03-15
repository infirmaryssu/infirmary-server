const crypto = require('crypto');
const { supabase } = require('../config/supabase');

const TABLE = 'password_reset_tokens';
const EXPIRY_HOURS = 1;

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function create(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + EXPIRY_HOURS * 60 * 60 * 1000);

  const { error } = await supabase.from(TABLE).insert({
    user_id: userId,
    token_hash: tokenHash,
    expires_at: expiresAt.toISOString(),
  });

  if (error) throw error;
  return { token, expiresAt };
}

async function findValidAndConsume(token) {
  const tokenHash = hashToken(token);
  const { data: row, error } = await supabase
    .from(TABLE)
    .select('id, user_id, expires_at')
    .eq('token_hash', tokenHash)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!row) return null;
  if (new Date(row.expires_at) < new Date()) return null;

  await supabase.from(TABLE).delete().eq('id', row.id);
  return { userId: row.user_id };
}

module.exports = {
  create,
  findValidAndConsume,
};
