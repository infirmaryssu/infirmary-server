-- medical-record-multi-image-schema.sql
-- Run this in Supabase SQL Editor after creating the initial `medical_records` table.
-- This adds:
-- 1) Legacy columns on `medical_records` (attachment_path / attachment_mime) for compatibility
-- 2) A new table `medical_record_attachments` to store multiple images per record

ALTER TABLE medical_records
  ADD COLUMN IF NOT EXISTS attachment_path TEXT,
  ADD COLUMN IF NOT EXISTS attachment_mime TEXT;

CREATE TABLE IF NOT EXISTS medical_record_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id UUID NOT NULL REFERENCES medical_records(id) ON DELETE CASCADE,
  attachment_path TEXT NOT NULL,
  attachment_mime TEXT NOT NULL,
  original_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_medical_record_attachments_record_id
  ON medical_record_attachments(record_id);
CREATE INDEX IF NOT EXISTS idx_medical_record_attachments_created_at
  ON medical_record_attachments(created_at DESC);

