-- users_auth: base table for all users (patients, admin, super_admin).
-- Run this FIRST before any other schema that REFERENCES users_auth(id).
-- Compatible with PostgreSQL / Supabase.

CREATE TABLE IF NOT EXISTS users_auth (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_type VARCHAR(50) NOT NULL,
  first_name VARCHAR(255) NOT NULL,
  middle_name VARCHAR(255),
  last_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  address TEXT NOT NULL,
  phone VARCHAR(50) NOT NULL,
  -- For students (new/old)
  student_number VARCHAR(20) UNIQUE,
  college VARCHAR(255),
  program VARCHAR(255),
  -- For employees
  employee_number VARCHAR(20) UNIQUE,
  -- QR code image/string (e.g. data URL or hosted URL)
  qr_code TEXT,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fast lookup by email (signup/login use LOWER(email))
CREATE INDEX IF NOT EXISTS idx_users_auth_email_lower ON users_auth(LOWER(email));

-- Optional: index for filtering by user_type (admin vs patient)
CREATE INDEX IF NOT EXISTS idx_users_auth_user_type ON users_auth(user_type);

-- Sequences for generated numbers (new student / employee)
CREATE SEQUENCE IF NOT EXISTS student_number_seq START 1;
CREATE SEQUENCE IF NOT EXISTS employee_number_seq START 1;

-- Defaults for auto-generated numbers (used when not explicitly provided)
ALTER TABLE users_auth
  ALTER COLUMN student_number SET DEFAULT ('NS-' || LPAD(nextval('student_number_seq')::text, 5, '0'));

ALTER TABLE users_auth
  ALTER COLUMN employee_number SET DEFAULT ('EM-' || LPAD(nextval('employee_number_seq')::text, 5, '0'));

COMMENT ON TABLE users_auth IS 'All users: patients (new/old/employee), admin, super_admin. Referenced by appointments, notifications, password_reset_tokens, etc.';
