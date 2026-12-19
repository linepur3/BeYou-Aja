require('dotenv').config();

const { verifyEmailConnection } = require('../src/auth/emailService');

verifyEmailConnection()
  .then(() => {
    console.log('Koneksi SMTP Gmail berhasil diverifikasi.');
  })
  .catch((error) => {
    console.error('Koneksi SMTP Gmail gagal:', error.message);
    process.exitCode = 1;
  });
