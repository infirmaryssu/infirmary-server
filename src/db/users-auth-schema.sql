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
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fast lookup by email (signup/login use LOWER(email))
CREATE INDEX IF NOT EXISTS idx_users_auth_email_lower ON users_auth(LOWER(email));

-- Optional: index for filtering by user_type (admin vs patient)
CREATE INDEX IF NOT EXISTS idx_users_auth_user_type ON users_auth(user_type);

COMMENT ON TABLE users_auth IS 'All users: patients (new/old/employee), admin, super_admin. Referenced by appointments, notifications, password_reset_tokens, etc.';
