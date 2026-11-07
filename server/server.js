require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { db, initializeDatabase } = require('./src/config/database');
const { dbGet } = require('./src/middlewares_helpers/sqlite3_helpers');
const productRoutes = require('./src/routes/productRoutes');
const customerRoutes = require('./src/routes/customerRoutes');
const salesRoutes = require('./src/routes/salesRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

/* Middleware */
app.use(cors());
app.use(express.json({ limit: '3mb' }));
app.use(express.urlencoded({ extended: true }));

/* Health check */
app.get('/api/health', async (_req, res) => {
  await dbGet('SELECT 1');
  res.json({ success: true, status: 'ok', database: 'ok' });
});

/* Root route */
app.get('/', (req, res) => {
  res.json({
    message: '🚀 Product API is running',
    endpoints: {
      'GET    /api/health': 'Periksa server dan database',
      'GET    /api/produk': 'Ambil daftar produk',
      'GET    /api/produk/:id': 'Ambil detail produk',
      'POST   /api/produk': 'Buat produk',
      'PUT    /api/produk/:id': 'Perbarui produk',
      'PATCH  /api/produk/:id/status': 'Ubah status produk',
      'DELETE /api/produk/:id': 'Hapus produk',
      'GET    /api/pelanggan': 'Ambil daftar pelanggan',
      'GET    /api/pelanggan/:id': 'Ambil detail pelanggan',
      'POST   /api/pelanggan': 'Buat pelanggan',
      'PUT    /api/pelanggan/:id': 'Perbarui pelanggan',
      'DELETE /api/pelanggan/:id': 'Hapus pelanggan tanpa riwayat penjualan',
      'GET    /api/penjualan': 'Ambil daftar transaksi',
      'GET    /api/penjualan/:id': 'Ambil detail transaksi',
      'POST   /api/penjualan': 'Buat transaksi beserta detail',
      'PATCH  /api/penjualan/:id/status': 'Ubah status transaksi',
    },
  });
});

/* Routes */
app.use('/api/produk', productRoutes);
app.use('/api/pelanggan', customerRoutes);
app.use('/api/penjualan', salesRoutes);

/* 404 */
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' },
  });
});

/* Error handler */
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600
    ? error.status
    : 500;

  if (status >= 500) {
    console.error('[Server Error]', error);
  }

  res.status(status).json({
    success: false,
    error: {
      code: status < 500 ? 'VALIDATION_ERROR' : 'INTERNAL_ERROR',
      message: status < 500
        ? 'Permintaan tidak valid.'
        : 'Terjadi kesalahan pada server.',
    },
  });
});

const closeDatabaseAfterStartupError = (error) => {
  console.error('Gagal memulai server:', error);
  db.close((closeError) => {
    if (closeError) {
      console.error('Gagal menutup koneksi SQLite:', closeError);
    }
    process.exitCode = 1;
  });
};

/* Start */
initializeDatabase()
  .then(() => {
    const server = app.listen(PORT, () => {
      console.log(`🚀 Server: http://localhost:${PORT}`);
    });
    server.on('error', closeDatabaseAfterStartupError);
  })
  .catch(closeDatabaseAfterStartupError);
