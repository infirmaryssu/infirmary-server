const {
  findByUserId,
  markAsRead: markOneAsRead,
  markAllAsRead: markAllAsReadModel,
  countUnread,
} = require('../models/notification.model');

async function getMyNotifications(req, res) {
  try {
    const userId = req.user.id;
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
    const notifications = await findByUserId(userId, { limit });
    const unreadCount = await countUnread(userId);
    return res.json({ notifications, unreadCount });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Get notifications error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function markAsRead(req, res) {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const updated = await markOneAsRead(id, userId);
    if (!updated) {
      return res.status(404).json({ message: 'Notification not found.' });
    }
    return res.json(updated);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Mark notification read error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function markAllAsRead(req, res) {
  try {
    const userId = req.user.id;
    await markAllAsReadModel(userId);
    return res.json({ ok: true });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Mark all notifications read error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

module.exports = {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
};
