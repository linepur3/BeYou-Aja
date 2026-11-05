const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const dbPath = path.resolve(__dirname, '../../database.sqlite');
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

const initializeDatabase = () =>
  new Promise((resolve, reject) => {
    db.run('PRAGMA foreign_keys = ON', (err) => {
      if (err) return reject(err);

      db.get('PRAGMA foreign_keys', (pragmaError, row) => {
        if (pragmaError) return reject(pragmaError);
        if (row.foreign_keys !== 1) {
          return reject(new Error('Foreign key SQLite gagal diaktifkan'));
        }

        db.exec(initSQL, (initError) => {
          if (initError) reject(initError);
          else resolve();
        });
      });
    });
  });


module.exports = { db, initializeDatabase };
