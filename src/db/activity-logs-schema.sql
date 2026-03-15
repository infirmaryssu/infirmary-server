-- Admin activity logs: only admin/super_admin actions are recorded; only super_admin can view.
-- Run this entire file in Supabase SQL Editor so that System Logs and activity logging work.
CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID REFERENCES users_auth(id) ON DELETE SET NULL,
  admin_user_name VARCHAR(255) NOT NULL,
  action_type VARCHAR(80) NOT NULL,
  message TEXT NOT NULL,
  changed_data JSONB,
  target_type VARCHAR(80),
  target_id VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_admin_user_id ON admin_activity_logs(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_action_type ON admin_activity_logs(action_type);
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_created_at ON admin_activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_target ON admin_activity_logs(target_type, target_id);

COMMENT ON TABLE admin_activity_logs IS 'Admin and super_admin actions; viewable by super_admin only';
