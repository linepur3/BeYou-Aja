const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'beyou-email-service-'));
const previousDatabasePath = process.env.DATABASE_PATH;
process.env.DATABASE_PATH = path.join(tempDir, 'email-service.sqlite');
const { db, initializeDatabase } = require('../config/database');
const { getEmailCredentials } = require('./emailService');

test('email credentials are unavailable when the server App Password is not configured', async () => {
  const originalPassword = process.env.GMAIL_APP_PASSWORD;
  delete process.env.GMAIL_APP_PASSWORD;
  try {
    await initializeDatabase();
    assert.equal(await getEmailCredentials(), null);
  } finally {
    if (originalPassword === undefined) delete process.env.GMAIL_APP_PASSWORD;
    else process.env.GMAIL_APP_PASSWORD = originalPassword;
  }
});

test('email credentials reject a malformed server App Password', async () => {
  const originalPassword = process.env.GMAIL_APP_PASSWORD;
  process.env.GMAIL_APP_PASSWORD = 'not-a-valid-app-password';
  try {
    await assert.rejects(getEmailCredentials(), /GMAIL_APP_PASSWORD harus berupa App Password Gmail 16 karakter/);
  } finally {
    if (originalPassword === undefined) delete process.env.GMAIL_APP_PASSWORD;
    else process.env.GMAIL_APP_PASSWORD = originalPassword;
  }
});

test.after(async () => {
  await new Promise((resolve, reject) => {
    db.close((error) => error ? reject(error) : resolve());
  });
  fs.rmSync(tempDir, { recursive: true, force: true });
  if (previousDatabasePath === undefined) delete process.env.DATABASE_PATH;
  else process.env.DATABASE_PATH = previousDatabasePath;
});
