const crypto = require('crypto');
const { dbAll, dbGet, dbRun } = require('../middlewares_helpers/sqlite3_helpers');
const {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
  signSessionToken,
  setSessionCookie,
  clearSessionCookie,
  toPublicUser,
  isBootstrapConfigured,
  isValidBootstrapToken,
} = require('../auth/authUtils');
const { sendAuthError } = require('../middlewares/authMiddleware');
const { sendPasswordResetEmail, isEmailConfigured } = require('../auth/emailService');

const isValidUsername = (username) => {
  if (typeof username !== 'string') return false;
  const normalized = username.trim();
  return normalized.length > 0 && Array.from(normalized).length <= 100 && !/[\u0000-\u001F\u007F]/.test(normalized);
};
const isValidEmail = (email) => typeof email === 'string' && email.trim().length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
const isEmailConflict = (error) => error.message?.includes('pengguna.email') || error.message?.includes('idx_pengguna_email_unique');
const isUsernameConflict = (error) => error.message?.includes('pengguna.username');

const isValidCredentials = (username, password) =>
  isValidUsername(username) &&
  typeof password === 'string' && password.length >= 8 && password.length <= 128;

const issuePasswordResetLink = async (user) => {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = Date.now() + 15 * 60 * 1000;
  await dbRun('INSERT OR REPLACE INTO auth_password_resets (id_pengguna, token_hash, expires_at) VALUES (?, ?, ?)', [user.id_pengguna, tokenHash, expiresAt]);
  try {
    await sendPasswordResetEmail(user.email, token);
  } catch (deliveryError) {
    try {
      await dbRun('DELETE FROM auth_password_resets WHERE id_pengguna = ? AND token_hash = ?', [user.id_pengguna, tokenHash]);
    } catch { /* Keep failed delivery from leaving a usable reset token. */ }
    throw Object.assign(new Error('Tautan reset gagal dikirim.'), { code: 'RESET_EMAIL_DELIVERY_FAILED', cause: deliveryError });
  }
};

const createUser = async ({ username, password, nama_lengkap, email, role }) => {
  const normalizedUsername = username.trim().toLowerCase();
  const passwordHash = await hashPassword(password);
  const id = crypto.randomUUID();
  await dbRun(
    `INSERT INTO pengguna (id_pengguna, username, password_hash, nama_lengkap, email, role)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, normalizedUsername, passwordHash, nama_lengkap.trim(), email.trim().toLowerCase(), role],
  );
  return dbGet(
    'SELECT id_pengguna, username, nama_lengkap, email, role, is_aktif, dibuat_pada FROM pengguna WHERE id_pengguna = ?',
    [id],
  );
};

const login = async (req, res, next) => {
  const { password } = req.body ?? {};
  const identifier = req.body?.identifier ?? req.body?.username;
  if (!(isValidUsername(identifier) || isValidEmail(identifier)) ||
      typeof password !== 'string' || password.length > 128) {
    return sendAuthError(res, 400, 'VALIDATION_ERROR', 'Username dan kata sandi wajib diisi dengan format yang valid.');
  }

  try {
    const user = await dbGet(
      `SELECT id_pengguna, username, password_hash, nama_lengkap, role, is_aktif, token_version
       FROM pengguna WHERE (username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE)`,
      [identifier.trim().toLowerCase(), identifier.trim().toLowerCase()],
    );
    const passwordMatches = await verifyPassword(password, user?.password_hash ?? DUMMY_PASSWORD_HASH);
    if (!user || !user.is_aktif || !passwordMatches) {
      return sendAuthError(res, 401, 'INVALID_CREDENTIALS', 'Username atau kata sandi salah.');
    }

    const publicUser = toPublicUser(user);
    const token = signSessionToken(user);
    setSessionCookie(res, token);
    return res.json({
      success: true,
      data: { user: publicUser, access_token: token, token_type: 'Bearer', expires_in: 28800 },
    });
  } catch (error) {
    next(error);
  }
};

const getBootstrapStatus = async (_req, res, next) => {
  try {
    const row = await dbGet('SELECT COUNT(*) AS count FROM pengguna');
    const hasUsers = Number(row?.count ?? 0) > 0;
    res.json({
      success: true,
      data: {
        has_users: hasUsers,
        setup_required: !hasUsers,
        can_bootstrap: !hasUsers && isBootstrapConfigured(),
      },
    });
  } catch (error) {
    next(error);
  }
};

const bootstrapAdmin = async (req, res, next) => {
  const { username, password, nama_lengkap, email, setup_token } = req.body ?? {};
  if (!isValidBootstrapToken(setup_token)) {
    return sendAuthError(res, 403, 'INVALID_SETUP_TOKEN', 'Token setup tidak valid.');
  }
  if (!isValidCredentials(username, password) || !isValidEmail(email) ||
      (nama_lengkap != null && (typeof nama_lengkap !== 'string' || nama_lengkap.trim().length < 2 || nama_lengkap.trim().length > 100))) {
    return sendAuthError(res, 400, 'VALIDATION_ERROR', 'Username atau kata sandi tidak memenuhi ketentuan.');
  }

  try {
    const normalizedUsername = username.trim().toLowerCase();
    const displayName = typeof nama_lengkap === 'string' && nama_lengkap.trim()
      ? nama_lengkap.trim()
      : username.trim();
    const passwordHash = await hashPassword(password);
    const id = crypto.randomUUID();
    const inserted = await dbRun(
      `INSERT INTO pengguna (id_pengguna, username, password_hash, nama_lengkap, email, role)
       SELECT ?, ?, ?, ?, ?, 'ADMIN'
       WHERE NOT EXISTS (SELECT 1 FROM pengguna)`,
      [id, normalizedUsername, passwordHash, displayName, email.trim().toLowerCase()],
    );
    if (inserted.changes === 0) {
      return sendAuthError(res, 409, 'SETUP_ALREADY_COMPLETED', 'Admin pertama sudah dibuat. Login untuk melanjutkan.');
    }

    const user = await dbGet(
      'SELECT id_pengguna, username, nama_lengkap, email, role, is_aktif, token_version, dibuat_pada FROM pengguna WHERE id_pengguna = ?',
      [id],
    );
    const token = signSessionToken({ ...user, token_version: 0 });
    setSessionCookie(res, token);
    return res.status(201).json({
      success: true,
      data: { user: toPublicUser(user), access_token: token, token_type: 'Bearer', expires_in: 28800 },
    });
  } catch (error) {
    if (isEmailConflict(error)) return sendAuthError(res, 409, 'EMAIL_TAKEN', 'Email sudah digunakan akun lain.');
    if (isUsernameConflict(error)) {
      return sendAuthError(res, 409, 'USERNAME_TAKEN', 'Username sudah digunakan.');
    }
    next(error);
  }
};

const me = (req, res) => res.json({ success: true, data: { user: req.user } });

const forgotPassword = async (req, res, next) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!isValidEmail(email)) return sendAuthError(res, 400, 'INVALID_EMAIL', 'Masukkan alamat email yang valid.');
  if (!isEmailConfigured()) return sendAuthError(res, 503, 'EMAIL_NOT_CONFIGURED', 'Pemulihan email belum siap. Minta Admin mengatur email pemulihan akun.');
  try {
    const user = await dbGet('SELECT id_pengguna, email FROM pengguna WHERE email = ? COLLATE NOCASE AND is_aktif = 1', [email]);
    if (user) {
      try {
        await issuePasswordResetLink(user);
      } catch (error) {
        if (error.code !== 'RESET_EMAIL_DELIVERY_FAILED') throw error;
        console.error('[password reset email] delivery failed:', error.cause?.message ?? error.message);
      }
    }
    return res.json({ success: true, message: 'Jika email akun terdaftar, tautan reset telah diminta. Periksa Inbox dan Spam.' });
  } catch (error) {
    return next(error);
  }
};

const resetPasswordWithToken = async (req, res, next) => {
  const { token, password } = req.body ?? {};
  if (typeof token !== 'string' || token.length < 32 || typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return sendAuthError(res, 400, 'VALIDATION_ERROR', 'Tautan reset tidak valid atau kata sandi baru belum memenuhi ketentuan.');
  }
  try {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const reset = await dbGet(
      `SELECT r.id_pengguna FROM auth_password_resets r
       JOIN pengguna u ON u.id_pengguna = r.id_pengguna
       WHERE r.token_hash = ? AND r.expires_at > ? AND u.is_aktif = 1`,
      [tokenHash, Date.now()],
    );
    if (!reset) return sendAuthError(res, 400, 'RESET_LINK_EXPIRED', 'Tautan reset tidak valid atau sudah kedaluwarsa. Minta tautan baru.');
    const passwordHash = await hashPassword(password);
    await dbRun('BEGIN IMMEDIATE');
    try {
      await dbRun('UPDATE pengguna SET password_hash = ?, token_version = token_version + 1 WHERE id_pengguna = ?', [passwordHash, reset.id_pengguna]);
      await dbRun('DELETE FROM auth_password_resets WHERE id_pengguna = ?', [reset.id_pengguna]);
      await dbRun('COMMIT');
    } catch (error) {
      await dbRun('ROLLBACK');
      throw error;
    }
    return res.json({ success: true, message: 'Kata sandi diperbarui. Silakan masuk kembali.' });
  } catch (error) { return next(error); }
};

const logout = async (req, res, next) => {
  try {
    await dbRun('UPDATE pengguna SET token_version = token_version + 1 WHERE id_pengguna = ?', [req.user.id_pengguna]);
    clearSessionCookie(res);
    res.json({ success: true, message: 'Anda telah logout.' });
  } catch (error) {
    next(error);
  }
};

const validateNewUser = ({ username, password, nama_lengkap, email, role }) => {
  if (nama_lengkap != null && (typeof nama_lengkap !== 'string' || nama_lengkap.trim().length < 2 || nama_lengkap.trim().length > 100)) {
    return { field: 'nama_lengkap', message: 'Nama lengkap harus berisi 2–100 karakter.' };
  }
  if (!isValidUsername(username)) {
    return { field: 'username', message: 'Nama pengguna wajib diisi dan maksimal 100 karakter.' };
  }
  if (!isValidEmail(email)) return { field: 'email', message: 'Masukkan alamat email yang valid untuk pemulihan akun.' };
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return { field: 'password', message: 'Kata sandi harus berisi 8–128 karakter.' };
  }
  if (!['ADMIN', 'SPG', 'KASIR'].includes(role)) {
    return { field: 'role', message: 'Pilih role Admin, SPG, atau Kasir.' };
  }
  return null;
};

const updateUserEmail = async (req, res, next) => {
  const email = req.body?.email;
  if (!isValidEmail(email)) return sendAuthError(res, 400, 'INVALID_EMAIL', 'Masukkan alamat email yang valid.');
  try {
    const result = await dbRun('UPDATE pengguna SET email = ? WHERE id_pengguna = ?', [email.trim().toLowerCase(), req.params.id]);
    if (!result.changes) return sendAuthError(res, 404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    const user = await dbGet('SELECT id_pengguna, username, nama_lengkap, email, role, is_aktif, dibuat_pada FROM pengguna WHERE id_pengguna = ?', [req.params.id]);
    return res.json({ success: true, data: toPublicUser(user) });
  } catch (error) {
    if (isEmailConflict(error)) return sendAuthError(res, 409, 'EMAIL_TAKEN', 'Email sudah digunakan akun lain.');
    return next(error);
  }
};

const sendUserPasswordReset = async (req, res, next) => {
  if (!isEmailConfigured()) return sendAuthError(res, 503, 'EMAIL_NOT_CONFIGURED', 'Email reset belum dikonfigurasi. Minta Admin memeriksa server/.env.');
  try {
    const user = await dbGet('SELECT id_pengguna, email, is_aktif FROM pengguna WHERE id_pengguna = ?', [req.params.id]);
    if (!user) return sendAuthError(res, 404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    if (!user.is_aktif) return sendAuthError(res, 409, 'USER_INACTIVE', 'Aktifkan akun sebelum mengirim tautan reset.');
    if (!user.email) return sendAuthError(res, 409, 'EMAIL_REQUIRED', 'Akun ini belum memiliki email. Atur email pemulihan terlebih dahulu.');

    try {
      await issuePasswordResetLink(user);
    } catch (error) {
      if (error.code !== 'RESET_EMAIL_DELIVERY_FAILED') throw error;
      console.error('[admin password reset email] delivery failed:', error.cause?.message ?? error.message);
      return sendAuthError(res, 502, 'EMAIL_DELIVERY_FAILED', 'Email reset gagal dikirim. Periksa konfigurasi Gmail dan coba lagi.');
    }
    return res.json({ success: true, message: `Tautan reset dikirim ke ${user.email}.` });
  } catch (error) {
    return next(error);
  }
};

const updateUserStatus = async (req, res, next) => {
  const isActive = req.body?.is_aktif;
  if (typeof isActive !== 'boolean') return sendAuthError(res, 400, 'INVALID_STATUS', 'Status akun harus berupa aktif atau nonaktif.');
  if (!isActive && req.params.id === req.authUser.id_pengguna) {
    return sendAuthError(res, 409, 'CANNOT_DISABLE_SELF', 'Admin tidak dapat menonaktifkan akunnya sendiri.');
  }

  let transactionOpen = false;
  try {
    await dbRun('BEGIN IMMEDIATE');
    transactionOpen = true;
    const user = await dbGet('SELECT id_pengguna, username, email, nama_lengkap, role, is_aktif, dibuat_pada FROM pengguna WHERE id_pengguna = ?', [req.params.id]);
    if (!user) {
      await dbRun('ROLLBACK');
      transactionOpen = false;
      return sendAuthError(res, 404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    }
    if (Boolean(user.is_aktif) === isActive) {
      await dbRun('COMMIT');
      transactionOpen = false;
      return res.json({ success: true, data: toPublicUser(user) });
    }
    if (!isActive && user.role === 'ADMIN') {
      const activeAdmins = await dbGet('SELECT COUNT(*) AS total FROM pengguna WHERE role = ? AND is_aktif = 1', ['ADMIN']);
      if (activeAdmins.total <= 1) {
        await dbRun('ROLLBACK');
        transactionOpen = false;
        return sendAuthError(res, 409, 'LAST_ACTIVE_ADMIN', 'Admin aktif terakhir tidak dapat dinonaktifkan. Buat atau aktifkan Admin lain terlebih dahulu.');
      }
    }

    await dbRun('UPDATE pengguna SET is_aktif = ?, token_version = token_version + 1 WHERE id_pengguna = ?', [isActive ? 1 : 0, user.id_pengguna]);
    if (!isActive) await dbRun('DELETE FROM auth_password_resets WHERE id_pengguna = ?', [user.id_pengguna]);
    await dbRun('COMMIT');
    transactionOpen = false;
    return res.json({ success: true, data: toPublicUser({ ...user, is_aktif: isActive }) });
  } catch (error) {
    if (transactionOpen) await dbRun('ROLLBACK').catch(() => {});
    return next(error);
  }
};

const listUsers = async (_req, res, next) => {
  try {
    const users = await dbAll(
      `SELECT id_pengguna, username, nama_lengkap, email, role, is_aktif, dibuat_pada
       FROM pengguna ORDER BY dibuat_pada DESC, nama_lengkap COLLATE NOCASE`,
    );
    res.json({ success: true, data: users.map(toPublicUser) });
  } catch (error) {
    next(error);
  }
};

const registerUser = async (req, res, next) => {
  const input = req.body ?? {};
  const invalidField = validateNewUser(input);
  if (invalidField) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Data akun tidak valid.',
        details: [invalidField],
      },
    });
  }

  try {
    const user = await createUser({
      ...input,
      nama_lengkap: typeof input.nama_lengkap === 'string'
        ? input.nama_lengkap.trim()
        : input.username.trim(),
    });
    res.status(201).json({ success: true, data: toPublicUser(user) });
  } catch (error) {
    if (isEmailConflict(error)) return res.status(409).json({ success: false, error: { code: 'EMAIL_TAKEN', message: 'Email sudah digunakan akun lain.' } });
    if (isUsernameConflict(error)) {
      return sendAuthError(res, 409, 'USERNAME_TAKEN', 'Username sudah digunakan.');
    }
    next(error);
  }
};

module.exports = { login, forgotPassword, resetPasswordWithToken, getBootstrapStatus, bootstrapAdmin, me, logout, listUsers, registerUser, updateUserEmail, sendUserPasswordReset, updateUserStatus };
