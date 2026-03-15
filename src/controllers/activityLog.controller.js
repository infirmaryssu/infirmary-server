const { findAll } = require('../models/activityLog.model');

function isSuperAdmin(user) {
  return user?.userType === 'super_admin';
}

async function getActivityLogs(req, res) {
  try {
    if (!isSuperAdmin(req.user)) {
      return res.status(403).json({ message: 'Super admin access required to view activity logs.' });
    }
    const { actionType, fromDate, toDate, limit, offset } = req.query;
    const logs = await findAll({
      actionType: actionType || 'all',
      fromDate: fromDate || null,
      toDate: toDate || null,
      limit: Math.min(parseInt(limit, 10) || 200, 500),
      offset: parseInt(offset, 10) || 0,
    });
    return res.json(logs);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Get activity logs error:', err);
    const msg = String(err?.message || err || '');
    const code = String(err?.code || '');
    const isMissingTable =
      code === '42P01' ||
      msg.includes('42P01') ||
      msg.includes('does not exist') ||
      (msg.includes('relation') && msg.includes('not exist'));
    if (isMissingTable) {
      return res.status(200).json({ logs: [], setupRequired: true });
    }
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

module.exports = {
  getActivityLogs,
};
