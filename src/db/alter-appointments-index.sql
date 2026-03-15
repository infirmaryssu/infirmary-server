-- Alter / migration: add index for slot availability queries
-- Run in Supabase SQL Editor if you already have the appointments table.
-- This speeds up counting remaining slots per date + time_slot.

CREATE INDEX IF NOT EXISTS idx_appointments_date_time_slot
  ON appointments(appointment_date, time_slot);
