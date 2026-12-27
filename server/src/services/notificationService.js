const crypto = require('crypto');
const { dbAll, dbGet, dbRun } = require('../helpers/sqlite3_helpers');

const CATEGORIES = ['auth', 'users', 'orders', 'sales', 'products', 'stock', 'customers', 'system'];

const createNotification = async ({ category, type, title, message, actorId = null, entityId = null, entityType = null }) => {
  if (!CATEGORIES.includes(category)) return;
  try {
    const admins = await dbAll(
      `SELECT DISTINCT p.id_pengguna
       FROM pengguna p
       JOIN pengguna_role pr ON pr.id_pengguna = p.id_pengguna
       JOIN role r ON r.id_role = pr.id_role
       WHERE p.is_aktif = 1 AND r.nama_role = 'ADMIN' AND (? IS NULL OR p.id_pengguna != ?)`,
      [actorId, actorId],
    );
    for (const admin of admins) {
      const preference = await dbGet(
        'SELECT enabled FROM notification_preferences WHERE id_pengguna = ? AND category = ?',
        [admin.id_pengguna, category],
      );
      if (preference?.enabled === 0) continue;
      await dbRun(
        `INSERT INTO notifications
         (id_notifikasi, id_pengguna, category, type, title, message, entity_type, entity_id, actor_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [crypto.randomUUID(), admin.id_pengguna, category, type, title, message, entityType, entityId, actorId],
      );
    }
  } catch (error) {
    // Notification delivery must never fail the business transaction/API request.
    console.error('[notification]', error.message);
  }
};

const listNotifications = async (userId, { limit = 50, unreadOnly = false } = {}) => {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  return dbAll(
    `SELECT n.id_notifikasi, n.category, n.type, n.title, n.message, n.entity_type,
            n.entity_id, n.is_read, n.created_at, p.nama_lengkap AS actor_name
     FROM notifications n
     LEFT JOIN pengguna p ON p.id_pengguna = n.actor_id
     WHERE n.id_pengguna = ? AND (? = 0 OR n.is_read = 0)
     ORDER BY n.created_at DESC LIMIT ?`,
    [userId, unreadOnly ? 1 : 0, safeLimit],
  );
};

const unreadCount = async (userId) => {
  const row = await dbGet('SELECT COUNT(*) AS total FROM notifications WHERE id_pengguna = ? AND is_read = 0', [userId]);
  return row?.total ?? 0;
};

const markRead = async (userId, id) => dbRun(
  'UPDATE notifications SET is_read = 1 WHERE id_notifikasi = ? AND id_pengguna = ?',
  [id, userId],
);

const markAllRead = async (userId) => dbRun(
  'UPDATE notifications SET is_read = 1 WHERE id_pengguna = ? AND is_read = 0',
  [userId],
);

const deleteNotification = async (userId, id) => dbRun(
  'DELETE FROM notifications WHERE id_notifikasi = ? AND id_pengguna = ?',
  [id, userId],
);

const getPreferences = async (userId) => {
  const rows = await dbAll('SELECT category, enabled FROM notification_preferences WHERE id_pengguna = ?', [userId]);
  const saved = new Map(rows.map((row) => [row.category, Boolean(row.enabled)]));
  return CATEGORIES.map((category) => ({ category, enabled: saved.get(category) ?? true }));
};

const updatePreferences = async (userId, preferences) => {
  for (const [category, enabled] of Object.entries(preferences)) {
    if (!CATEGORIES.includes(category) || typeof enabled !== 'boolean') continue;
    await dbRun(
      `INSERT INTO notification_preferences (id_pengguna, category, enabled)
       VALUES (?, ?, ?)
       ON CONFLICT(id_pengguna, category) DO UPDATE SET enabled = excluded.enabled`,
      [userId, category, enabled ? 1 : 0],
    );
  }
  return getPreferences(userId);
};

module.exports = { CATEGORIES, createNotification, listNotifications, unreadCount, markRead, markAllRead, deleteNotification, getPreferences, updatePreferences };
