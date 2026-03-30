const bcrypt = require('bcryptjs');
const { supabase } = require('../config/supabase');
const QRCode = require('qrcode');

const TABLE = 'users_auth';

/**
 * Public origin of the React app (used inside QR codes). Set on the **server** env in production.
 * Supports CLIENT_PUBLIC_URL, FRONTEND_URL, or PUBLIC_APP_URL (any one).
 * Example: https://infirmary.yourschool.edu
 */
function getPublicClientBaseUrl() {
  const raw =
    process.env.CLIENT_PUBLIC_URL ||
    process.env.FRONTEND_URL ||
    process.env.PUBLIC_APP_URL ||
    '';
  const trimmed = String(raw).trim().replace(/\/$/, '');
  if (trimmed) return trimmed;
  if (process.env.NODE_ENV === 'production') {
    // eslint-disable-next-line no-console
    console.error(
      '[infirmary] CLIENT_PUBLIC_URL is not set. QR codes will use http://localhost:5173. Add CLIENT_PUBLIC_URL (or FRONTEND_URL) to your production server environment with your live site URL.'
    );
  }
  return 'http://localhost:5173';
}

function buildKioskCheckInUrl(idValue) {
  const base = getPublicClientBaseUrl();
  return `${base}/kiosk?checkIn=${encodeURIComponent(idValue)}`;
}

async function generateQrDataUrlForUserRow(user) {
  const idValue = user.student_number || user.employee_number || null;
  if (!idValue) return null;
  const qrText = buildKioskCheckInUrl(idValue);
  return QRCode.toDataURL(qrText);
}

/** Rebuild every stored kiosk QR image using current CLIENT_PUBLIC_URL (run once after fixing production env). */
async function regenerateAllKioskQrCodes() {
  const { data: rows, error } = await supabase
    .from(TABLE)
    .select('id, student_number, employee_number');

  if (error) throw error;
  if (!rows?.length) return { updated: 0 };

  let updated = 0;
  for (const row of rows) {
    const idValue = row.student_number || row.employee_number;
    if (!idValue) continue;
    const qrDataUrl = await generateQrDataUrlForUserRow(row);
    if (!qrDataUrl) continue;
    const { error: upErr } = await supabase
      .from(TABLE)
      .update({ qr_code: qrDataUrl })
      .eq('id', row.id);
    if (upErr) throw upErr;
    updated += 1;
  }
  return { updated, baseUrl: getPublicClientBaseUrl() };
}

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

async function findUserByStudentNumber(studentNumber) {
  const raw = String(studentNumber || '');
  const normalized = raw.trim().toUpperCase();
  if (!normalized) return null;

  const noSpaces = normalized.replace(/\s+/g, '');
  const withoutNsPrefix = normalized.startsWith('NS-') ? normalized.slice(3) : normalized;
  const withNsPrefix = normalized.startsWith('NS-') ? normalized : `NS-${withoutNsPrefix}`;

  const candidates = Array.from(
    new Set([normalized, noSpaces, withoutNsPrefix, withNsPrefix].filter(Boolean))
  );

  const { data: byCandidates, error: candidateErr } = await supabase
    .from(TABLE)
    .select('*')
    .in('student_number', candidates)
    .limit(1)
    .maybeSingle();

  if (candidateErr) throw candidateErr;
  if (byCandidates) return byCandidates;

  // Fallback for legacy rows that may contain hidden spaces or mixed formatting.
  const fallbackPattern = withoutNsPrefix.replace(/[%_]/g, '\\$&');
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .ilike('student_number', `%${fallbackPattern}%`)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

async function findUserByEmployeeNumber(employeeNumber) {
  const normalized = String(employeeNumber || '').trim().toUpperCase();
  if (!normalized) return null;

  const candidates = Array.from(
    new Set([normalized, normalized.replace(/\s+/g, '')].filter(Boolean))
  );

  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .in('employee_number', candidates)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

function generateStudentNumber() {
  const num = Math.floor(Math.random() * 100000);
  return `NS-${String(num).padStart(5, '0')}`;
}

function generateEmployeeNumber() {
  const num = Math.floor(Math.random() * 100000);
  return `EM-${String(num).padStart(5, '0')}`;
}

async function createUser(payload) {
  const hashedPassword = await bcrypt.hash(payload.password, 10);

  // Start with nulls so DB defaults (if any) are not used accidentally
  let studentNumber = null;
  let employeeNumber = null;

  if (payload.userType === 'new') {
    // Auto-generate student number for NEW students only
    studentNumber = generateStudentNumber();
  } else if (payload.userType === 'old') {
    // OLD students must provide their existing student number
    studentNumber = payload.studentNumber || null;
  } else if (payload.userType === 'employee') {
    // Employees get only an employee number
    employeeNumber = generateEmployeeNumber();
  }

  const insertData = {
    user_type: payload.userType,
    first_name: payload.firstName,
    middle_name: payload.middleName || null,
    last_name: payload.lastName,
    email: payload.email.toLowerCase(),
    address: payload.address,
    phone: payload.phone,
    student_number: studentNumber,
    college: payload.college || null,
    program: payload.program || null,
    employee_number: employeeNumber,
    password_hash: hashedPassword,
  };

  const { data, error } = await supabase
    .from(TABLE)
    .insert(insertData)
    .select('*')
    .single();

  if (error) throw error;
  let user = data;

  // Generate QR code payload based on assigned identifier
  try {
    let qrPayload = null;
    if (user.user_type === 'new' || user.user_type === 'old') {
      const idValue = user.student_number;
      if (idValue) {
        qrPayload = {
          type: 'student',
          userType: user.user_type,
          studentNumber: idValue,
          name: [user.first_name, user.last_name].filter(Boolean).join(' '),
        };
      }
    } else if (user.user_type === 'employee') {
      const idValue = user.employee_number;
      if (idValue) {
        qrPayload = {
          type: 'employee',
          employeeNumber: idValue,
          name: [user.first_name, user.last_name].filter(Boolean).join(' '),
        };
      }
    }

    if (qrPayload) {
      // Encode a public URL so phone cameras open the browser (JSON alone shows as plain text / "object").
      const idValue =
        qrPayload.studentNumber || qrPayload.employeeNumber || null;
      const qrText =
        idValue != null
          ? buildKioskCheckInUrl(idValue)
          : JSON.stringify(qrPayload);
      const qrDataUrl = await QRCode.toDataURL(qrText);
      const { data: updated, error: updateError } = await supabase
        .from(TABLE)
        .update({ qr_code: qrDataUrl })
        .eq('id', user.id)
        .select('*')
        .single();
      if (updateError) throw updateError;
      user = updated;
    }
  } catch (err) {
    // QR generation failure should not block signup; just log server-side
    // eslint-disable-next-line no-console
    console.error('QR code generation error:', err);
  }

  return user;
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
  findUserByStudentNumber,
  findUserByEmployeeNumber,
  createUser,
  verifyPassword,
  updatePasswordById,
  getPublicClientBaseUrl,
  buildKioskCheckInUrl,
  regenerateAllKioskQrCodes,
};

