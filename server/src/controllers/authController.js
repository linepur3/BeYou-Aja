const crypto = require('crypto');
const { dbAll, dbGet, dbRun } = require('../helpers/sqlite3_helpers');
const {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
  signSessionToken,
  setSessionCookie,
  clearSessionCookie,
  toPublicUser,
} = require('../auth/authUtils');
const { sendAuthError } = require('../middlewares/authMiddleware');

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
      `SELECT id_pengguna, username, password_hash, nama_lengkap, email, role, is_aktif, token_version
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

const me = (req, res) => res.json({ success: true, data: { user: req.user } });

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


const updateOwnEmail = async (req, res, next) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!isValidEmail(email)) return sendAuthError(res, 400, 'INVALID_EMAIL', 'Masukkan alamat email yang valid.');
  try {
    await dbRun('UPDATE pengguna SET email = ? WHERE id_pengguna = ?', [email, req.authUser.id_pengguna]);
    const user = await dbGet(
      'SELECT id_pengguna, username, nama_lengkap, email, role, is_aktif, dibuat_pada FROM pengguna WHERE id_pengguna = ?',
      [req.authUser.id_pengguna],
    );
    return res.json({ success: true, data: toPublicUser(user) });
  } catch (error) {
    if (isEmailConflict(error)) return sendAuthError(res, 409, 'EMAIL_TAKEN', 'Email sudah digunakan akun lain.');
    return next(error);
  }
};

const changeOwnPassword = async (req, res, next) => {
  const currentPassword = req.body?.current_password;
  const newPassword = req.body?.new_password;
  if (typeof currentPassword !== 'string' || currentPassword.length < 1 ||
      typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
    return sendAuthError(res, 400, 'VALIDATION_ERROR', 'Kata sandi saat ini wajib diisi dan kata sandi baru harus 8–128 karakter.');
  }
  try {
    const current = await dbGet(
      'SELECT id_pengguna, password_hash FROM pengguna WHERE id_pengguna = ? AND is_aktif = 1',
      [req.authUser.id_pengguna],
    );
    if (!current || !(await verifyPassword(currentPassword, current.password_hash))) {
      return sendAuthError(res, 400, 'CURRENT_PASSWORD_INCORRECT', 'Kata sandi saat ini tidak sesuai.');
    }
    if (await verifyPassword(newPassword, current.password_hash)) {
      return sendAuthError(res, 400, 'PASSWORD_UNCHANGED', 'Kata sandi baru harus berbeda dari kata sandi saat ini.');
    }

    const passwordHash = await hashPassword(newPassword);
    await dbRun(
      'UPDATE pengguna SET password_hash = ?, token_version = token_version + 1 WHERE id_pengguna = ?',
      [passwordHash, current.id_pengguna],
    );
    const updatedUser = await dbGet(
      'SELECT id_pengguna, username, nama_lengkap, email, role, is_aktif, token_version, dibuat_pada FROM pengguna WHERE id_pengguna = ?',
      [current.id_pengguna],
    );
    const accessToken = signSessionToken(updatedUser);
    setSessionCookie(res, accessToken);
    return res.json({ success: true, data: { user: toPublicUser(updatedUser), access_token: accessToken } });
  } catch (error) {
    return next(error);
  }
};

const adminUpdateUserPassword = async (req, res, next) => {
  if (req.params.id === req.authUser.id_pengguna) {
    return sendAuthError(res, 409, 'USE_SELF_SERVICE_PASSWORD_CHANGE', 'Gunakan Pengaturan Akun untuk mengganti kata sandi sendiri.');
  }
  const password = req.body?.password;
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return sendAuthError(res, 400, 'INVALID_PASSWORD', 'Kata sandi sementara harus berisi 8–128 karakter.');
  }
  try {
    const passwordHash = await hashPassword(password);
    const result = await dbRun(
      'UPDATE pengguna SET password_hash = ?, token_version = token_version + 1 WHERE id_pengguna = ?',
      [passwordHash, req.params.id],
    );
    if (!result.changes) return sendAuthError(res, 404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    return res.json({ success: true, message: 'Kata sandi akun berhasil diatur ulang. Sesi lama telah dicabut.' });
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

module.exports = { login, me, logout, listUsers, registerUser, updateUserEmail, updateOwnEmail, changeOwnPassword, adminUpdateUserPassword, updateUserStatus };
