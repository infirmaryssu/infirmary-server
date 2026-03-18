-- Infirmary Booking Schema
-- Run this in Supabase SQL Editor or your PostgreSQL client
--
-- REQUIRED: Create users_auth first (other tables reference it):
--   Run: users-auth-schema.sql
-- Then run this file, then: password-reset-tokens-schema.sql, activity-logs-schema.sql

-- Slot definitions: 2 schedules per day, 50 slots each
CREATE TABLE IF NOT EXISTS slot_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  time_slot VARCHAR(50) NOT NULL UNIQUE,
  max_capacity INT NOT NULL DEFAULT 50,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed the 2 default slots
INSERT INTO slot_definitions (time_slot, max_capacity, sort_order) VALUES
  ('08:00 - 11:00', 50, 1),
  ('13:00 - 16:00', 50, 2)
ON CONFLICT (time_slot) DO NOTHING;

-- Appointments table (references slot_definitions)
CREATE TABLE IF NOT EXISTS appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users_auth(id) ON DELETE CASCADE,
  slot_definition_id UUID NOT NULL REFERENCES slot_definitions(id) ON DELETE RESTRICT,
  appointment_code VARCHAR(20) NOT NULL UNIQUE,
  patient_name VARCHAR(255) NOT NULL,
  service VARCHAR(50) NOT NULL CHECK (service IN ('Dental', 'Medical', 'Nutrition')),
  subcategory VARCHAR(100) NOT NULL,
  purpose VARCHAR(255) NOT NULL,
  appointment_date DATE NOT NULL,
  time_slot VARCHAR(50) NOT NULL,
  notes TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'Ongoing' CHECK (status IN ('Ongoing', 'Success', 'Cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_appointments_user_id ON appointments(user_id);
CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);
CREATE INDEX IF NOT EXISTS idx_appointments_code ON appointments(appointment_code);
CREATE INDEX IF NOT EXISTS idx_appointments_slot_definition_id ON appointments(slot_definition_id);
-- Composite index for slot availability counts (remaining slots by date + time_slot)
CREATE INDEX IF NOT EXISTS idx_appointments_date_time_slot ON appointments(appointment_date, time_slot);

-- Optional: trigger to auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS appointments_updated_at ON appointments;
CREATE TRIGGER appointments_updated_at
  BEFORE UPDATE ON appointments
  FOR EACH ROW
  EXECUTE PROCEDURE update_updated_at_column();

-- Notifications: booking confirmations and status changes
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users_auth(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);

-- Consultation / BP logs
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

-- Medical records (admin module)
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

-- Queues (kiosk check-in)
CREATE TABLE IF NOT EXISTS queues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users_auth(id) ON DELETE CASCADE,
  queue_number VARCHAR(20) NOT NULL,
  appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Waiting',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_queues_user_id ON queues(user_id);
CREATE INDEX IF NOT EXISTS idx_queues_created_at ON queues(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_queues_status ON queues(status);

-- For existing DB: run migrate-add-slot-definitions.sql, notifications-schema.sql, consultation-logs-schema.sql, medical-records-schema.sql
