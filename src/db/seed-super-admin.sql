-- Super Admin seed for users_auth
-- Run in Supabase SQL Editor after users_auth table exists.
-- Requires pgcrypto extension for password hashing (Supabase has it enabled).

-- Enable pgcrypto if not already (Supabase usually has it)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Optional: create users_auth table if it does not exist (adjust if your table differs)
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

-- Insert Super Admin (skip if email already exists)
-- Default password: ChangeMe123! — change it after first login or replace in script.
INSERT INTO users_auth (
  user_type,
  first_name,
  middle_name,
  last_name,
  email,
  address,
  phone,
  password_hash
) VALUES (
  'super_admin',
  'Super',
  NULL,
  'Admin',
  'superadmin@infirmary.local',
  'System',
  '+0000000000',
  crypt('ChangeMe123!', gen_salt('bf', 10))
)
ON CONFLICT (email) DO NOTHING;

-- To use a different password, replace 'ChangeMe123!' above with your password.
-- To update an existing super admin password:
-- UPDATE users_auth
-- SET password_hash = crypt('YourNewPassword', gen_salt('bf', 10))
-- WHERE email = 'superadmin@infirmary.local';
