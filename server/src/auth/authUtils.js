const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);
const SESSION_COOKIE = 'beyou_session';
const SESSION_TTL_SECONDS = 60 * 60 * 8;
const SCRYPT_COST = 16384;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const DUMMY_PASSWORD_HASH = [
  'scrypt',
  SCRYPT_COST,
  SCRYPT_BLOCK_SIZE,
  SCRYPT_PARALLELIZATION,
  Buffer.alloc(16).toString('base64url'),
  Buffer.alloc(64).toString('base64url'),
].join('$');

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error('JWT_SECRET wajib diisi dengan secret acak minimal 32 byte.');
  }
  return secret;
};

const hashPassword = async (password) => {
  const salt = crypto.randomBytes(16);
  const derivedKey = await scrypt(password, salt, 64, {
    N: SCRYPT_COST,
    r: SCRYPT_BLOCK_SIZE,
    p: SCRYPT_PARALLELIZATION,
  });
  return [
    'scrypt',
    SCRYPT_COST,
    SCRYPT_BLOCK_SIZE,
    SCRYPT_PARALLELIZATION,
    salt.toString('base64url'),
    derivedKey.toString('base64url'),
  ].join('$');
};

const verifyPassword = async (password, encodedHash) => {
  if (typeof encodedHash !== 'string') return false;
  const [algorithm, cost, blockSize, parallelization, saltText, keyText] = encodedHash.split('$');
  if (algorithm !== 'scrypt' || !cost || !blockSize || !parallelization || !saltText || !keyText) {
    return false;
  }

  try {
    const expected = Buffer.from(keyText, 'base64url');
    const actual = await scrypt(password, Buffer.from(saltText, 'base64url'), expected.length, {
      N: Number(cost),
      r: Number(blockSize),
      p: Number(parallelization),
    });
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
};

const encodeBase64Url = (value) => Buffer.from(value).toString('base64url');

const signSessionToken = (user) => {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = encodeBase64Url(JSON.stringify({
    sub: user.id_pengguna,
    role: user.role,
    ver: user.token_version,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  }));
  const content = `${header}.${payload}`;
  const signature = crypto.createHmac('sha256', getJwtSecret()).update(content).digest('base64url');
  return `${content}.${signature}`;
};

const verifySessionToken = (token) => {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    if (header.alg !== 'HS256' || header.typ !== 'JWT') return null;

    const content = `${parts[0]}.${parts[1]}`;
    const expected = crypto.createHmac('sha256', getJwtSecret()).update(content).digest();
    const actual = Buffer.from(parts[2], 'base64url');
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;

    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (
      typeof payload.sub !== 'string' ||
      !Number.isInteger(payload.ver) ||
      !Number.isInteger(payload.exp) ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
};

const parseCookies = (header = '') => Object.fromEntries(
  header.split(';').map((part) => {
    const separator = part.indexOf('=');
    if (separator < 0) return ['', ''];
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    try {
      return [name, decodeURIComponent(value)];
    } catch {
      return [name, ''];
    }
  }).filter(([name]) => name),
);

const cookieOptions = () => [
  `${SESSION_COOKIE}=`,
  'Path=/',
  'HttpOnly',
  'SameSite=Strict',
  'Max-Age=0',
  ...(process.env.NODE_ENV === 'production' ? ['Secure'] : []),
].join('; ');

const setSessionCookie = (res, token) => {
  res.setHeader('Set-Cookie', [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${SESSION_TTL_SECONDS}`,
    ...(process.env.NODE_ENV === 'production' ? ['Secure'] : []),
  ].join('; '));
};

const clearSessionCookie = (res) => res.setHeader('Set-Cookie', cookieOptions());

const toPublicUser = (user) => ({
  id_pengguna: user.id_pengguna,
  username: user.username,
  ...(user.email ? { email: user.email } : {}),
  nama_lengkap: user.nama_lengkap,
  role: user.role,
  is_aktif: Boolean(user.is_aktif),
  ...(user.dibuat_pada ? { dibuat_pada: user.dibuat_pada } : {}),
});

const isBootstrapConfigured = () =>
  typeof process.env.ADMIN_BOOTSTRAP_TOKEN === 'string' &&
  Buffer.byteLength(process.env.ADMIN_BOOTSTRAP_TOKEN) >= 32;

const isValidBootstrapToken = (token) => {
  if (!isBootstrapConfigured() || typeof token !== 'string') return false;
  const expected = Buffer.from(process.env.ADMIN_BOOTSTRAP_TOKEN);
  const actual = Buffer.from(token);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
};

module.exports = {
  SESSION_COOKIE,
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  parseCookies,
  setSessionCookie,
  clearSessionCookie,
  toPublicUser,
  isBootstrapConfigured,
  isValidBootstrapToken,
};
