const { dbGet } = require('../middlewares_helpers/sqlite3_helpers');
const {
  SESSION_COOKIE,
  parseCookies,
  verifySessionToken,
  toPublicUser,
} = require('../auth/authUtils');

const sendAuthError = (res, status, code, message) => res.status(status).json({
  success: false,
  error: { code, message },
});

const requireAuth = async (req, res, next) => {
  const authorization = req.get('authorization') ?? '';
  const bearer = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  const cookieToken = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  const payload = verifySessionToken(bearer || cookieToken);
  if (!payload) {
    return sendAuthError(res, 401, 'UNAUTHENTICATED', 'Sesi tidak valid atau sudah berakhir. Silakan login kembali.');
  }

  try {
    const user = await dbGet(
      `SELECT id_pengguna, username, nama_lengkap, role, is_aktif, token_version
       FROM pengguna WHERE id_pengguna = ?`,
      [payload.sub],
    );
    if (!user || !user.is_aktif || user.token_version !== payload.ver) {
      return sendAuthError(res, 401, 'UNAUTHENTICATED', 'Sesi tidak valid atau sudah berakhir. Silakan login kembali.');
    }
    req.user = toPublicUser(user);
    req.authUser = user;
    next();
  } catch (error) {
    next(error);
  }
};

const allowRoles = (...roles) => (req, res, next) => {
  if (!req.user) {
    return sendAuthError(res, 401, 'UNAUTHENTICATED', 'Silakan login untuk melanjutkan.');
  }
  if (!roles.includes(req.user.role)) {
    return sendAuthError(res, 403, 'FORBIDDEN', 'Akun Anda tidak memiliki akses ke fitur ini.');
  }
  next();
};

module.exports = { requireAuth, allowRoles, sendAuthError };
