const test = require('node:test');
const assert = require('node:assert/strict');
const {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  toPublicUser,
} = require('./authUtils');

test('passwords are stored as salted scrypt hashes and verified correctly', async () => {
  const password = 'ContohPassword!123';
  const firstHash = await hashPassword(password);
  const secondHash = await hashPassword(password);

  assert.notEqual(firstHash, password);
  assert.notEqual(firstHash, secondHash, 'Each password hash should use a unique salt.');
  assert.equal(await verifyPassword(password, firstHash), true);
  assert.equal(await verifyPassword('password-salah', firstHash), false);
});

test('session tokens validate signature, expiry claims, user id, role and token version', () => {
  process.env.JWT_SECRET = 'test-secret-with-at-least-32-bytes-long';
  const user = {
    id_pengguna: 'user-123',
    role: 'SPG',
    token_version: 3,
  };

  const token = signSessionToken(user);
  const payload = verifySessionToken(token);

  assert.equal(payload.sub, user.id_pengguna);
  assert.equal(payload.role, user.role);
  assert.equal(payload.ver, user.token_version);
  assert.equal(verifySessionToken(token + 'tampered'), null);
});

test('public user serialization does not expose password hashes or token version', () => {
  const user = toPublicUser({
    id_pengguna: 'user-123',
    username: 'admin',
    nama_lengkap: 'Admin',
    email: 'admin@example.com',
    role: 'ADMIN',
    is_aktif: 1,
    password_hash: 'secret-hash',
    token_version: 9,
  });

  assert.equal(user.email, 'admin@example.com');
  assert.equal(user.is_aktif, true);
  assert.equal(Object.hasOwn(user, 'password_hash'), false);
  assert.equal(Object.hasOwn(user, 'token_version'), false);
});
