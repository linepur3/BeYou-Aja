const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { hashPassword, verifyPassword } = require('../auth/authUtils');

const dbPath = path.resolve(process.env.DATABASE_PATH || path.resolve(__dirname, '../../database.sqlite'));
const initSQL = fs.readFileSync(
  path.join(__dirname, '../sql_scripts/init.sql'),
  'utf8'
);

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ Gagal konek SQLite:', err.message);
    process.exit(1);
  }
  console.log('✅ Terhubung ke SQLite:', dbPath);
});

const run = (sql, params = []) => new Promise((resolve, reject) => {
  db.run(sql, params, (error) => (error ? reject(error) : resolve()));
});

const get = (sql, params = []) => new Promise((resolve, reject) => {
  db.get(sql, params, (error, row) => (error ? reject(error) : resolve(row)));
});

const all = (sql, params = []) => new Promise((resolve, reject) => {
  db.all(sql, params, (error, rows) => (error ? reject(error) : resolve(rows)));
});

const exec = (sql) => new Promise((resolve, reject) => {
  db.exec(sql, (error) => (error ? reject(error) : resolve()));
});

const migrateSalesSchema = async () => {
  const columns = await all('PRAGMA table_info(penjualan)');
  if (columns.length === 0) return;
  const customerColumn = columns.find((column) => column.name === 'id_pelanggan');
  const needsRebuild = !columns.some((column) => column.name === 'id_kasir') ||
    !columns.some((column) => column.name === 'id_pesanan_sementara') ||
    customerColumn?.notnull === 1;
  if (!needsRebuild) return;

  await run('PRAGMA foreign_keys = OFF');
  try {
    await run('BEGIN IMMEDIATE');
    await run('DROP TABLE IF EXISTS penjualan_rebuild');
    await exec(`
      CREATE TABLE penjualan_rebuild (
        id_penjualan TEXT PRIMARY KEY,
        no_penjualan TEXT NOT NULL UNIQUE,
        id_pelanggan TEXT,
        id_kasir TEXT,
        id_pesanan_sementara TEXT UNIQUE,
        tanggal_penjualan TEXT NOT NULL,
        metode_bayar TEXT NOT NULL CHECK (metode_bayar IN ('Tunai', 'QRIS', 'Debit', 'Kredit')),
        status TEXT NOT NULL CHECK (status IN ('Tertunda', 'Selesai', 'Dibatalkan')),
        total_penjualan INTEGER NOT NULL CHECK (total_penjualan >= 0),
        jumlah_bayar INTEGER NOT NULL CHECK (jumlah_bayar >= 0),
        FOREIGN KEY (id_pelanggan) REFERENCES pelanggan(id_pelanggan)
          ON UPDATE CASCADE ON DELETE SET NULL,
        FOREIGN KEY (id_kasir) REFERENCES pengguna(id_pengguna)
          ON UPDATE CASCADE ON DELETE SET NULL,
        FOREIGN KEY (id_pesanan_sementara) REFERENCES pesanan_sementara(id_pesanan_sementara)
          ON UPDATE CASCADE ON DELETE RESTRICT
      );
    `);
    await run(`
      INSERT INTO penjualan_rebuild (
        id_penjualan, no_penjualan, id_pelanggan, id_kasir, id_pesanan_sementara,
        tanggal_penjualan, metode_bayar, status, total_penjualan, jumlah_bayar
      )
      SELECT
        id_penjualan, no_penjualan, id_pelanggan, NULL, NULL,
        tanggal_penjualan, metode_bayar, status, total_penjualan, jumlah_bayar
      FROM penjualan
    `);
    await run('DROP TABLE penjualan');
    await run('ALTER TABLE penjualan_rebuild RENAME TO penjualan');
    await exec(`
      CREATE INDEX IF NOT EXISTS idx_penjualan_pelanggan ON penjualan(id_pelanggan);
      CREATE INDEX IF NOT EXISTS idx_penjualan_tanggal ON penjualan(tanggal_penjualan);
      CREATE INDEX IF NOT EXISTS idx_penjualan_kasir ON penjualan(id_kasir);
    `);
    await run('COMMIT');
  } catch (error) {
    try {
      await run('ROLLBACK');
    } catch (rollbackError) {
      console.error('[database migration] rollback failed', rollbackError);
    }
    throw error;
  } finally {
    await run('PRAGMA foreign_keys = ON');
  }
};

const migrateUserEmailSchema = async () => {
  const columns = await all('PRAGMA table_info(pengguna)');
  if (columns.length && !columns.some((column) => column.name === 'email')) {
    await run('ALTER TABLE pengguna ADD COLUMN email TEXT COLLATE NOCASE');
  }
  if (columns.length && !columns.some((column) => column.name === 'initial_setup_required')) {
    await run('ALTER TABLE pengguna ADD COLUMN initial_setup_required INTEGER NOT NULL DEFAULT 0');
  }
  await run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_pengguna_email_unique
    ON pengguna(email COLLATE NOCASE) WHERE email IS NOT NULL AND length(trim(email)) > 0`);

  const resetColumns = await all('PRAGMA table_info(auth_password_resets)');
  if (resetColumns.length && !resetColumns.some((column) => column.name === 'otp_hash')) {
    await run('ALTER TABLE auth_password_resets ADD COLUMN otp_hash TEXT');
  }
  if (resetColumns.length && !resetColumns.some((column) => column.name === 'otp_attempts')) {
    await run('ALTER TABLE auth_password_resets ADD COLUMN otp_attempts INTEGER NOT NULL DEFAULT 0');
  }
};

const seedLocalAdmin = async () => {
  const existing = await get(
    'SELECT id_pengguna, username, password_hash, email FROM pengguna WHERE username = ?',
    ['admin'],
  );
  if (process.env.NODE_ENV === 'production') {
    if (existing && !existing.email && await verifyPassword('admin12345', existing.password_hash)) {
      await run(
        'UPDATE pengguna SET initial_setup_required = 1 WHERE id_pengguna = ?',
        [existing.id_pengguna],
      );
    }
    return;
  }

  if (existing) {
    const hadPlaceholderEmail = existing.email === 'admin@beyou.local';
    // Remove the placeholder email from the previous local seed; it is not a real recovery address.
    await run(
      "UPDATE pengguna SET email = NULL WHERE id_pengguna = ? AND email = 'admin@beyou.local'",
      [existing.id_pengguna],
    );
    let passwordHash = existing.password_hash;
    // Upgrade only the known old development default; never overwrite a customized password.
    if (await verifyPassword('Admin12345', existing.password_hash)) {
      passwordHash = await hashPassword('admin12345');
      await run(
        'UPDATE pengguna SET password_hash = ?, token_version = token_version + 1 WHERE id_pengguna = ?',
        [passwordHash, existing.id_pengguna],
      );
      console.log('Kata sandi Admin development lama diperbarui ke admin12345.');
    }
    if ((!existing.email || hadPlaceholderEmail) && await verifyPassword('admin12345', passwordHash)) {
      await run(
        'UPDATE pengguna SET initial_setup_required = 1 WHERE id_pengguna = ?',
        [existing.id_pengguna],
      );
    }
    return;
  }

  const anyUser = await get('SELECT id_pengguna FROM pengguna LIMIT 1');
  if (anyUser) return;

  const passwordHash = await hashPassword('admin12345');
  await run(
    `INSERT INTO pengguna (
       id_pengguna, username, password_hash, nama_lengkap, email, role, initial_setup_required
     ) VALUES (?, ?, ?, ?, NULL, 'ADMIN', 1)`,
    [crypto.randomUUID(), 'admin', passwordHash, 'Admin'],
  );
  console.log('Akun Admin development dibuat: admin / admin12345. Ganti sebelum penggunaan nyata.');
};

const initializeDatabase = async () => {
  await run('PRAGMA foreign_keys = ON');
  const beforeInit = await get('PRAGMA foreign_keys');
  if (beforeInit.foreign_keys !== 1) {
    throw new Error('Foreign key SQLite gagal diaktifkan');
  }

  await migrateSalesSchema();
  await exec(initSQL);
  await migrateUserEmailSchema();

  // Backfill legacy single-role accounts into the new many-to-many relation.
  await run(`INSERT OR IGNORE INTO pengguna_role (id_pengguna, id_role)
    SELECT p.id_pengguna, r.id_role
    FROM pengguna p JOIN role r ON r.nama_role = p.role`);

  await run('PRAGMA foreign_keys = ON');
  const afterMigration = await get('PRAGMA foreign_keys');
  if (afterMigration.foreign_keys !== 1) {
    throw new Error('Foreign key SQLite gagal diaktifkan setelah migrasi');
  }
  const violations = await all('PRAGMA foreign_key_check');
  if (violations.length > 0) {
    throw new Error(`Migrasi menghasilkan ${violations.length} pelanggaran foreign key`);
  }
  await seedLocalAdmin();
  await run(`INSERT OR IGNORE INTO pengguna_role (id_pengguna, id_role)
    SELECT id_pengguna, (SELECT id_role FROM role WHERE nama_role = pengguna.role)
    FROM pengguna WHERE role IN ('ADMIN', 'SPG', 'KASIR')`);
};


module.exports = { db, initializeDatabase };
