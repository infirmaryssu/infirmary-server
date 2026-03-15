-- Consultation / BP logs
-- Run in Supabase SQL Editor after users_auth exists.

CREATE TABLE IF NOT EXISTS consultation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users_auth(id) ON DELETE CASCADE,
  recorded_by UUID NOT NULL REFERENCES users_auth(id) ON DELETE SET NULL,
  systolic INT NOT NULL,
  diastolic INT NOT NULL,
  notes TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_consultation_logs_user_id ON consultation_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_consultation_logs_recorded_at ON consultation_logs(recorded_at DESC);

