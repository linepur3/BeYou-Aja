const service = require('../services/notificationService');

const fail = (res, status, code, message) => res.status(status).json({ success: false, error: { code, message } });

const list = async (req, res, next) => {
  try {
    const unreadOnly = req.query.unread === 'true';
    const [data, unread_count] = await Promise.all([
      service.listNotifications(req.authUser.id_pengguna, { limit: req.query.limit, unreadOnly }),
      service.unreadCount(req.authUser.id_pengguna),
    ]);
    return res.json({ success: true, data, unread_count });
  } catch (error) { return next(error); }
};

const preferences = async (req, res, next) => {
  try { return res.json({ success: true, data: await service.getPreferences(req.authUser.id_pengguna) }); }
  catch (error) { return next(error); }
};

const updatePreferences = async (req, res, next) => {
  const preferences = req.body?.preferences;
  if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)) {
    return fail(res, 400, 'VALIDATION_ERROR', 'Preferensi notifikasi tidak valid.');
  }
  try { return res.json({ success: true, data: await service.updatePreferences(req.authUser.id_pengguna, preferences) }); }
  catch (error) { return next(error); }
};

const readOne = async (req, res, next) => {
  try {
    const result = await service.markRead(req.authUser.id_pengguna, req.params.id);
    if (!result.changes) return fail(res, 404, 'NOT_FOUND', 'Notifikasi tidak ditemukan.');
    return res.json({ success: true });
  } catch (error) { return next(error); }
};

const readAll = async (req, res, next) => {
  try {
    await service.markAllRead(req.authUser.id_pengguna);
    return res.json({ success: true });
  } catch (error) { return next(error); }
};

const remove = async (req, res, next) => {
  try {
    const result = await service.deleteNotification(req.authUser.id_pengguna, req.params.id);
    if (!result.changes) return fail(res, 404, 'NOT_FOUND', 'Notifikasi tidak ditemukan.');
    return res.json({ success: true });
  } catch (error) { return next(error); }
};

module.exports = { list, preferences, updatePreferences, readOne, readAll, remove };
