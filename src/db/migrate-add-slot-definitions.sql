-- Migration: Add slot_definitions and connect to existing appointments
-- Run this if you already have an appointments table without slot_definitions

-- 1. Create slot_definitions table (if not exists)
CREATE TABLE IF NOT EXISTS slot_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  time_slot VARCHAR(50) NOT NULL UNIQUE,
  max_capacity INT NOT NULL DEFAULT 50,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Seed the 2 default slots
INSERT INTO slot_definitions (time_slot, max_capacity, sort_order) VALUES
  ('08:00 - 11:00', 50, 1),
  ('13:00 - 16:00', 50, 2)
ON CONFLICT (time_slot) DO NOTHING;

-- 3. Add slot_definition_id to appointments (nullable first)
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS slot_definition_id UUID REFERENCES slot_definitions(id) ON DELETE RESTRICT;

-- 4. Backfill: link existing appointments to slot_definitions by time_slot
UPDATE appointments a
SET slot_definition_id = sd.id
FROM slot_definitions sd
WHERE sd.time_slot = a.time_slot
  AND a.slot_definition_id IS NULL;

-- 5. Make column required (only if all rows were updated)
-- ALTER TABLE appointments ALTER COLUMN slot_definition_id SET NOT NULL;
