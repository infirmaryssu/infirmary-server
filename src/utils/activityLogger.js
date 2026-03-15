const activityLogModel = require('../models/activityLog.model');

function isAdmin(user) {
  return user?.userType === 'admin' || user?.userType === 'super_admin';
}

/**
 * Record an admin activity. Call from controllers after an admin action.
 * @param {Object} options
 * @param {Object} options.user - req.user (must have id, name or firstName+lastName)
 * @param {string} options.actionType - e.g. 'appointment_status', 'medical_record_created', 'consultation_log_created', 'admin_login', 'super_admin_login'
 * @param {string} options.message - Human-readable description
 * @param {Object} [options.changedData] - Optional JSON of what changed
 * @param {string} [options.targetType] - e.g. 'appointment', 'medical_record', 'consultation_log'
 * @param {string} [options.targetId] - Target entity id
 */
async function logAdminActivity(options) {
  const { user, actionType, message, changedData, targetType, targetId } = options;
  if (!user || !isAdmin(user)) return;
  const adminName = user.name || [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || user.email || 'Unknown';
  try {
    await activityLogModel.create({
      adminUserId: user.id,
      adminUserName: adminName,
      actionType,
      message,
      changedData: changedData || null,
      targetType: targetType || null,
      targetId: targetId != null ? String(targetId) : null,
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Activity log write error:', err);
  }
}

module.exports = { logAdminActivity, isAdmin };
