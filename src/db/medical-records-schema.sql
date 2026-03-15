-- Medical records (admin module)
-- Run in Supabase SQL Editor after users_auth exists.

CREATE TABLE IF NOT EXISTS medical_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users_auth(id) ON DELETE CASCADE,
  recorded_by UUID NOT NULL REFERENCES users_auth(id) ON DELETE SET NULL,
  title VARCHAR(255) NOT NULL,
  notes TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_medical_records_user_id ON medical_records(user_id);
CREATE INDEX IF NOT EXISTS idx_medical_records_recorded_at ON medical_records(recorded_at DESC);

