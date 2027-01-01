const crypto = require('crypto');
const { dbAll, dbGet, dbRun } = require('../helpers/sqlite3_helpers');
const { createNotification } = require('../services/notificationService');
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
const {
  getEmailCredentials,
  sendPasswordResetEmail,
} = require('../services/emailService');

const RESET_TOKEN_TTL_SECONDS = 30 * 60;
const MAX_RESET_OTP_ATTEMPTS = 5;
const hashResetOtp = (userId, otp) => crypto.createHash('sha256').update(`${userId}:${otp}`).digest('hex');
const logEmailServiceFailure = (error) => console.error('[Password reset email] Delivery failed', {
  code: error.code ?? 'UNKNOWN',
  responseCode: error.responseCode ?? null,
  command: error.command ?? null,
});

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

const createUser = async ({ username, password, nama_lengkap, email, roles }) => {
  const normalizedUsername = username.trim().toLowerCase();
  const passwordHash = await hashPassword(password);
  const id = crypto.randomUUID();
  await dbRun(
    `INSERT INTO pengguna (id_pengguna, username, password_hash, nama_lengkap, email, role)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, normalizedUsername, passwordHash, nama_lengkap.trim(), email.trim().toLowerCase(), roles[0]],
  );
  for (const role of roles) {
    await dbRun('INSERT INTO pengguna_role (id_pengguna, id_role) SELECT ?, id_role FROM role WHERE nama_role = ?', [id, role]);
  }
  const user = await dbGet(
    'SELECT id_pengguna, username, nama_lengkap, email, role, is_aktif, dibuat_pada FROM pengguna WHERE id_pengguna = ?',
    [id],
  );
  return toPublicUser({ ...user, roles });
};

const login = async (req, res, next) => {
  const { password } = req.body ?? {};
  let requestedRole = req.body?.role;
  const identifier = req.body?.identifier ?? req.body?.username;
  if (!(isValidUsername(identifier) || isValidEmail(identifier)) ||
      typeof password !== 'string' || password.length > 128) {
    return sendAuthError(res, 400, 'VALIDATION_ERROR', 'Username dan kata sandi wajib diisi dengan format yang valid.');
  }

  try {
    const user = await dbGet(
      `SELECT id_pengguna, username, password_hash, nama_lengkap, email, role, is_aktif,
              initial_setup_required, token_version
       FROM pengguna WHERE (username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE)`,
      [identifier.trim().toLowerCase(), identifier.trim().toLowerCase()],
    );
    const passwordMatches = await verifyPassword(password, user?.password_hash ?? DUMMY_PASSWORD_HASH);
    if (!user || !user.is_aktif || !passwordMatches) {
      return sendAuthError(res, 401, 'INVALID_CREDENTIALS', 'Username atau kata sandi salah.');
    }

    const assignedRoles = (await dbAll('SELECT r.nama_role FROM pengguna_role pr JOIN role r ON r.id_role = pr.id_role WHERE pr.id_pengguna = ?', [user.id_pengguna])).map((row) => row.nama_role);
    if (!assignedRoles.length && user.role) assignedRoles.push(user.role);
    if (!requestedRole && assignedRoles.length === 1) requestedRole = assignedRoles[0];
    if (!['ADMIN', 'SPG', 'KASIR'].includes(requestedRole) || !assignedRoles.includes(requestedRole)) {
      return sendAuthError(res, 403, 'ROLE_REQUIRED', 'Pilih role yang terdaftar pada akun untuk aplikasi ini.');
    }
    const sessionUser = { ...user, role: requestedRole, roles: assignedRoles };
    const publicUser = toPublicUser(sessionUser);
    if (user.initial_setup_required) {
      return res.json({
        success: true,
        data: { user: publicUser, requires_initial_setup: true },
      });
    }
    const token = signSessionToken(sessionUser);
    setSessionCookie(res, token);
    await createNotification({ category: 'auth', type: 'login_success', title: 'Login berhasil', message: `${user.nama_lengkap} berhasil login melalui aplikasi ${requestedRole === 'ADMIN' ? 'Web Admin' : requestedRole === 'SPG' ? 'Mobile SPG' : 'Desktop Kasir'}.`, actorId: user.id_pengguna, entityType: 'user', entityId: user.id_pengguna });
    return res.json({
      success: true,
      data: { user: publicUser, access_token: token, token_type: 'Bearer', expires_in: 28800 },
    });
  } catch (error) {
    next(error);
  }
};

const completeInitialSetup = async (req, res, next) => {
  const { original_password, username, email, password } = req.body ?? {};
  if (typeof original_password !== 'string' || original_password.length > 128 ||
      !isValidUsername(username) || !isValidEmail(email) ||
      typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return sendAuthError(res, 400, 'VALIDATION_ERROR', 'Username, email, dan kata sandi baru harus diisi dengan format yang valid.');
  }

  let transactionOpen = false;
  try {
    await dbRun('BEGIN IMMEDIATE');
    transactionOpen = true;
    const admin = await dbGet(
      `SELECT id_pengguna, username, password_hash, nama_lengkap, email, role, is_aktif,
              initial_setup_required, token_version
       FROM pengguna WHERE username = 'admin' COLLATE NOCASE AND role = 'ADMIN'
         AND initial_setup_required = 1`,
    );
    if (!admin || !(await verifyPassword(original_password, admin.password_hash))) {
      await dbRun('ROLLBACK');
      transactionOpen = false;
      return sendAuthError(res, 401, 'INITIAL_SETUP_EXPIRED', 'Akun awal sudah disiapkan atau kata sandi awal tidak sesuai.');
    }
    if (await verifyPassword(password, admin.password_hash)) {
      await dbRun('ROLLBACK');
      transactionOpen = false;
      return sendAuthError(res, 400, 'PASSWORD_UNCHANGED', 'Kata sandi baru harus berbeda dari kata sandi awal.');
    }

    const passwordHash = await hashPassword(password);
    await dbRun(
      `UPDATE pengguna
       SET username = ?, nama_lengkap = ?, email = ?, password_hash = ?,
           initial_setup_required = 0, token_version = token_version + 1
       WHERE id_pengguna = ? AND initial_setup_required = 1`,
      [username.trim().toLowerCase(), username.trim(), email.trim().toLowerCase(), passwordHash, admin.id_pengguna],
    );
    const updatedUser = await dbGet(
      `SELECT id_pengguna, username, nama_lengkap, email, role, is_aktif, token_version
       FROM pengguna WHERE id_pengguna = ?`,
      [admin.id_pengguna],
    );
    await dbRun('COMMIT');
    transactionOpen = false;

    const accessToken = signSessionToken(updatedUser);
    setSessionCookie(res, accessToken);
    return res.json({
      success: true,
      data: { user: toPublicUser(updatedUser), access_token: accessToken, token_type: 'Bearer', expires_in: 28800 },
    });
  } catch (error) {
    if (transactionOpen) await dbRun('ROLLBACK').catch(() => {});
    if (isEmailConflict(error)) return sendAuthError(res, 409, 'EMAIL_TAKEN', 'Email sudah digunakan akun lain.');
    if (isUsernameConflict(error)) return sendAuthError(res, 409, 'USERNAME_TAKEN', 'Username sudah digunakan.');
    return next(error);
  }
};

const requestPasswordReset = async (req, res, next) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!isValidEmail(email)) return sendAuthError(res, 400, 'INVALID_EMAIL', 'Masukkan alamat email yang valid.');

  try {
    const isDevelopment = process.env.NODE_ENV === 'development';
    const credentials = await getEmailCredentials();
    if (!isDevelopment && !credentials) {
      return sendAuthError(
        res,
        503,
        'EMAIL_NOT_CONFIGURED',
        'Layanan email belum disiapkan di server. Hubungi administrator.',
      );
    }
    const user = await dbGet(
      'SELECT id_pengguna, email FROM pengguna WHERE email = ? COLLATE NOCASE AND is_aktif = 1',
      [email],
    );
    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const otp = String(crypto.randomInt(100000, 1000000));
      const otpHash = hashResetOtp(user.id_pengguna, otp);
      const expiresAt = Math.floor(Date.now() / 1000) + RESET_TOKEN_TTL_SECONDS;
      await dbRun(
        `INSERT INTO auth_password_resets (id_pengguna, token_hash, otp_hash, otp_attempts, expires_at)
         VALUES (?, ?, ?, 0, ?)
         ON CONFLICT(id_pengguna) DO UPDATE SET
           token_hash = excluded.token_hash,
           otp_hash = excluded.otp_hash,
           otp_attempts = 0,
           expires_at = excluded.expires_at`,
        [user.id_pengguna, tokenHash, otpHash, expiresAt],
      );
      if (credentials) {
        try {
          await sendPasswordResetEmail(user.email, token, credentials, otp);
        } catch (error) {
          await dbRun('DELETE FROM auth_password_resets WHERE id_pengguna = ?', [user.id_pengguna]);
          logEmailServiceFailure(error);
        }
      } else {
        const resetUrl = new URL('/', process.env.WEB_APP_URL || 'http://localhost:5173');
        resetUrl.searchParams.set('reset_token', token);
        return res.json({
          success: true,
          message: 'Mode development: gunakan tautan atau kode lokal berikut untuk mengatur ulang kata sandi.',
          data: { reset_url: resetUrl.toString(), dev_otp: otp },
        });
      }
    }
    return res.json({
      success: true,
      message: 'Jika email terdaftar, kode OTP dan tautan verifikasi untuk mengatur ulang kata sandi akan segera dikirim.',
    });
  } catch (error) {
    return next(error);
  }
};

const resetPassword = async (req, res, next) => {
  const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
  const password = req.body?.password;

  const isTokenMode = /^[a-f0-9]{64}$/.test(token);
  const isOtpMode = !isTokenMode && isValidEmail(email) && /^\d{6}$/.test(otp);

  if ((!isTokenMode && !isOtpMode) ||
      typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return sendAuthError(res, 400, 'VALIDATION_ERROR', 'Kode verifikasi atau kata sandi baru tidak valid.');
  }

  let transactionOpen = false;
  try {
    await dbRun('BEGIN IMMEDIATE');
    transactionOpen = true;
    const now = Math.floor(Date.now() / 1000);
    let reset;

    if (isTokenMode) {
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      reset = await dbGet(
        `SELECT r.id_pengguna, r.expires_at, u.password_hash
         FROM auth_password_resets r
         JOIN pengguna u ON u.id_pengguna = r.id_pengguna
         WHERE r.token_hash = ? AND u.is_aktif = 1`,
        [tokenHash],
      );
      if (!reset || reset.expires_at <= now) {
        await dbRun('ROLLBACK');
        transactionOpen = false;
        return sendAuthError(res, 400, 'RESET_LINK_INVALID', 'Tautan reset tidak valid atau sudah kedaluwarsa. Minta tautan baru.');
      }
    } else {
      reset = await dbGet(
        `SELECT r.id_pengguna, r.otp_hash, r.otp_attempts, r.expires_at, u.password_hash
         FROM auth_password_resets r
         JOIN pengguna u ON u.id_pengguna = r.id_pengguna
         WHERE u.email = ? COLLATE NOCASE AND u.is_aktif = 1`,
        [email],
      );
      if (!reset || !reset.otp_hash || reset.expires_at <= now) {
        await dbRun('ROLLBACK');
        transactionOpen = false;
        return sendAuthError(res, 400, 'RESET_OTP_INVALID', 'Kode OTP tidak valid atau sudah kedaluwarsa. Minta kode baru.');
      }
      const candidateHash = Buffer.from(hashResetOtp(reset.id_pengguna, otp), 'hex');
      const expectedHash = Buffer.from(reset.otp_hash, 'hex');
      const otpMatches = candidateHash.length === expectedHash.length && crypto.timingSafeEqual(candidateHash, expectedHash);
      if (!otpMatches) {
        const nextAttempts = (reset.otp_attempts ?? 0) + 1;
        if (nextAttempts >= MAX_RESET_OTP_ATTEMPTS) {
          await dbRun('DELETE FROM auth_password_resets WHERE id_pengguna = ?', [reset.id_pengguna]);
          await dbRun('COMMIT');
          transactionOpen = false;
          return sendAuthError(res, 400, 'RESET_OTP_LOCKED', 'Terlalu banyak percobaan kode OTP. Silakan minta kode baru.');
        }
        await dbRun('UPDATE auth_password_resets SET otp_attempts = ? WHERE id_pengguna = ?', [nextAttempts, reset.id_pengguna]);
        await dbRun('COMMIT');
        transactionOpen = false;
        return sendAuthError(res, 400, 'RESET_OTP_INVALID', 'Kode OTP tidak sesuai. Periksa kembali email Anda.');
      }
    }

    if (await verifyPassword(password, reset.password_hash)) {
      await dbRun('ROLLBACK');
      transactionOpen = false;
      return sendAuthError(res, 400, 'PASSWORD_UNCHANGED', 'Kata sandi baru harus berbeda dari kata sandi saat ini.');
    }

    const passwordHash = await hashPassword(password);
    await dbRun(
      'UPDATE pengguna SET password_hash = ?, token_version = token_version + 1 WHERE id_pengguna = ?',
      [passwordHash, reset.id_pengguna],
    );
    await dbRun('DELETE FROM auth_password_resets WHERE id_pengguna = ?', [reset.id_pengguna]);
    await dbRun('COMMIT');
    transactionOpen = false;
    return res.json({ success: true, message: 'Kata sandi berhasil diatur ulang. Silakan login dengan kata sandi baru.' });
  } catch (error) {
    if (transactionOpen) await dbRun('ROLLBACK').catch(() => {});
    return next(error);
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

const validateNewUser = (input) => {
  const { username, password, nama_lengkap, email, role } = input;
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
  const roles = Array.isArray(input.roles) ? input.roles : [role];
  if (!roles.length || roles.some((item) => !['ADMIN', 'SPG', 'KASIR'].includes(item)) || new Set(roles).size !== roles.length) {
    return { field: 'roles', message: 'Pilih minimal satu role yang valid.' };
  }
  return null;
};

const updateUserRoles = async (req, res, next) => {
  const roles = req.body?.roles;
  if (!Array.isArray(roles) || roles.length === 0 ||
      roles.some((role) => !['ADMIN', 'SPG', 'KASIR'].includes(role)) ||
      new Set(roles).size !== roles.length) {
    return sendAuthError(res, 400, 'INVALID_ROLES', 'Pilih minimal satu role yang valid.');
  }
  if (req.params.id === req.authUser.id_pengguna && !roles.includes('ADMIN')) {
    return sendAuthError(res, 409, 'CANNOT_REMOVE_OWN_ADMIN', 'Admin tidak dapat menghapus role Admin dari akunnya sendiri.');
  }
  let transactionOpen = false;
  try {
    await dbRun('BEGIN IMMEDIATE');
    transactionOpen = true;
    const target = await dbGet('SELECT id_pengguna FROM pengguna WHERE id_pengguna = ?', [req.params.id]);
    if (!target) {
      await dbRun('ROLLBACK');
      transactionOpen = false;
      return sendAuthError(res, 404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    }
    const currentRoles = (await dbAll('SELECT r.nama_role FROM pengguna_role pr JOIN role r ON r.id_role = pr.id_role WHERE pr.id_pengguna = ?', [req.params.id])).map((row) => row.nama_role);
    if (currentRoles.includes('ADMIN') && !roles.includes('ADMIN')) {
      const activeAdmins = await dbGet(`SELECT COUNT(DISTINCT p.id_pengguna) AS total
        FROM pengguna p JOIN pengguna_role pr ON pr.id_pengguna = p.id_pengguna
        JOIN role r ON r.id_role = pr.id_role
        WHERE r.nama_role = 'ADMIN' AND p.is_aktif = 1`);
      if (activeAdmins.total <= 1) {
        await dbRun('ROLLBACK');
        transactionOpen = false;
        return sendAuthError(res, 409, 'LAST_ACTIVE_ADMIN', 'Role Admin dari Admin aktif terakhir tidak dapat dihapus.');
      }
    }
    await dbRun('DELETE FROM pengguna_role WHERE id_pengguna = ?', [req.params.id]);
    for (const role of roles) {
      await dbRun('INSERT INTO pengguna_role (id_pengguna, id_role) SELECT ?, id_role FROM role WHERE nama_role = ?', [req.params.id, role]);
    }
    await dbRun('UPDATE pengguna SET role = ?, token_version = token_version + 1 WHERE id_pengguna = ?', [roles[0], req.params.id]);
    await dbRun('COMMIT');
    transactionOpen = false;
    const user = await dbGet('SELECT id_pengguna, username, nama_lengkap, email, role, is_aktif, dibuat_pada FROM pengguna WHERE id_pengguna = ?', [req.params.id]);
    await createNotification({ category: 'users', type: 'user_roles_updated', title: 'Role pengguna diperbarui', message: `Hak akses akun ${user.nama_lengkap} telah diubah.`, actorId: req.authUser.id_pengguna, entityType: 'user', entityId: req.params.id });
    return res.json({ success: true, data: toPublicUser({ ...user, roles }) });
  } catch (error) {
    if (transactionOpen) await dbRun('ROLLBACK').catch(() => {});
    return next(error);
  }
};

const updateUserEmail = async (req, res, next) => {
  const email = req.body?.email;
  if (!isValidEmail(email)) return sendAuthError(res, 400, 'INVALID_EMAIL', 'Masukkan alamat email yang valid.');
  try {
    const result = await dbRun('UPDATE pengguna SET email = ? WHERE id_pengguna = ?', [email.trim().toLowerCase(), req.params.id]);
    if (!result.changes) return sendAuthError(res, 404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    const user = await dbGet('SELECT id_pengguna, username, nama_lengkap, email, role, is_aktif, dibuat_pada FROM pengguna WHERE id_pengguna = ?', [req.params.id]);
    await createNotification({ category: 'users', type: 'user_email_updated', title: 'Email pemulihan diperbarui', message: `Email pemulihan akun ${user.nama_lengkap} telah diubah.`, actorId: req.authUser.id_pengguna, entityType: 'user', entityId: req.params.id });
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
    await createNotification({ category: 'auth', type: 'password_changed', title: 'Kata sandi diperbarui', message: `Kata sandi akun ${updatedUser.nama_lengkap} berhasil diubah.`, actorId: updatedUser.id_pengguna, entityType: 'user', entityId: updatedUser.id_pengguna });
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
    return sendAuthError(res, 400, 'INVALID_PASSWORD', 'Kata sandi baru harus berisi 8–128 karakter.');
  }
  try {
    const passwordHash = await hashPassword(password);
    const result = await dbRun(
      'UPDATE pengguna SET password_hash = ?, token_version = token_version + 1 WHERE id_pengguna = ?',
      [passwordHash, req.params.id],
    );
    if (!result.changes) return sendAuthError(res, 404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    await createNotification({ category: 'users', type: 'user_password_reset', title: 'Kata sandi pengguna diatur ulang', message: `Admin mengatur ulang kata sandi akun ${req.params.id}.`, actorId: req.authUser.id_pengguna, entityType: 'user', entityId: req.params.id });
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
    const targetHasAdminRole = await dbGet(`SELECT 1 AS found FROM pengguna_role pr JOIN role r ON r.id_role = pr.id_role WHERE pr.id_pengguna = ? AND r.nama_role = 'ADMIN'`, [user.id_pengguna]);
    if (!isActive && targetHasAdminRole) {
      const activeAdmins = await dbGet(`SELECT COUNT(DISTINCT p.id_pengguna) AS total
        FROM pengguna p JOIN pengguna_role pr ON pr.id_pengguna = p.id_pengguna
        JOIN role r ON r.id_role = pr.id_role
        WHERE r.nama_role = 'ADMIN' AND p.is_aktif = 1`);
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
    await createNotification({ category: 'users', type: 'user_status_changed', title: 'Status akun diperbarui', message: `Akun ${user.nama_lengkap} ${isActive ? 'diaktifkan' : 'dinonaktifkan'}.`, actorId: req.authUser.id_pengguna, entityType: 'user', entityId: user.id_pengguna });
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
    const data = await Promise.all(users.map(async (user) => {
      const roles = (await dbAll('SELECT r.nama_role FROM pengguna_role pr JOIN role r ON r.id_role = pr.id_role WHERE pr.id_pengguna = ?', [user.id_pengguna])).map((row) => row.nama_role);
      return toPublicUser({ ...user, roles: roles.length ? roles : [user.role] });
    }));
    res.json({ success: true, data });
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
    const roles = Array.isArray(input.roles) ? input.roles : [input.role];
    const user = await createUser({
      ...input,
      roles,
      nama_lengkap: typeof input.nama_lengkap === 'string'
        ? input.nama_lengkap.trim()
        : input.username.trim(),
    });
    await createNotification({ category: 'users', type: 'user_created', title: 'Akun pengguna baru', message: `Akun ${user.nama_lengkap} berhasil didaftarkan.`, actorId: req.authUser.id_pengguna, entityType: 'user', entityId: user.id_pengguna });
    res.status(201).json({ success: true, data: toPublicUser(user) });
  } catch (error) {
    if (isEmailConflict(error)) return res.status(409).json({ success: false, error: { code: 'EMAIL_TAKEN', message: 'Email sudah digunakan akun lain.' } });
    if (isUsernameConflict(error)) {
      return sendAuthError(res, 409, 'USERNAME_TAKEN', 'Username sudah digunakan.');
    }
    next(error);
  }
};

module.exports = {
  login,
  completeInitialSetup,
  requestPasswordReset,
  resetPassword,
  me,
  logout,
  listUsers,
  registerUser,
  updateUserEmail,
  updateUserRoles,
  updateOwnEmail,
  changeOwnPassword,
  adminUpdateUserPassword,
  updateUserStatus,
};
