const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
if (!process.env.NODE_ENV) process.env.NODE_ENV = 'development';

const ensureLocalJwtSecret = () => {
  const secretPath = path.resolve(__dirname, '.local-auth-secret');
  let secret;
  try {
    secret = fs.readFileSync(secretPath, 'utf8').trim();
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  if (!secret || Buffer.byteLength(secret) < 32) {
    secret = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretPath, `${secret}\n`, { flag: 'w', mode: 0o600 });
  }
  process.env.JWT_SECRET = secret;
};

try {
  ensureLocalJwtSecret();
} catch (error) {
  console.error('Gagal menyiapkan secret autentikasi:', error.message);
  process.exit(1);
}
const express = require('express');
const cors = require('cors');
const { db, initializeDatabase } = require('./src/config/database');
const { dbGet } = require('./src/helpers/sqlite3_helpers');
const authRoutes = require('./src/routes/authRoutes');
const userRoutes = require('./src/routes/userRoutes');
const productRoutes = require('./src/routes/productRoutes');
const customerRoutes = require('./src/routes/customerRoutes');
const salesRoutes = require('./src/routes/salesRoutes');
const orderRoutes = require('./src/routes/orderRoutes');
const inventoryRoutes = require('./src/routes/inventoryRoutes');
const notificationRoutes = require('./src/routes/notificationRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

/* Middleware */
const allowedOrigins = new Set((process.env.CORS_ORIGINS || [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
].join(','))
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean));

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error('Origin tidak diizinkan oleh konfigurasi CORS.'));
  },
  credentials: true,
}));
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
      'POST   /api/auth/login': 'Login pengguna',
      'POST   /api/auth/initial-setup': 'Selesaikan setup Admin awal satu kali',
      'POST   /api/auth/password/reset/request': 'Kirim tautan reset kata sandi melalui email',
      'POST   /api/auth/password/reset': 'Atur ulang kata sandi dengan token email',
      'PATCH  /api/auth/email': 'Ubah email pemulihan akun yang sedang login',
      'PATCH  /api/auth/password/change': 'Ubah kata sandi akun yang sedang login',
      'GET    /api/auth/me': 'Informasi sesi aktif',
      'POST   /api/auth/logout': 'Akhiri sesi aktif',
      'GET    /api/pengguna': 'Daftar pengguna (Admin)',
      'POST   /api/pengguna': 'Daftarkan pengguna (Admin)',
      'PATCH  /api/pengguna/:id/email': 'Atur email pemulihan pengguna (Admin)',
      'PATCH  /api/pengguna/:id/password': 'Atur kata sandi sementara pengguna lain (Admin)',
      'GET    /api/produk': 'Ambil daftar produk',
      'GET    /api/produk/:id': 'Ambil detail produk',
      'POST   /api/produk': 'Buat produk',
      'PUT    /api/produk/:id': 'Perbarui produk',
      'PATCH  /api/produk/:id/status': 'Ubah status produk',
      'DELETE /api/produk/:id': 'Hapus produk',
      'GET    /api/persediaan/riwayat': 'Riwayat perubahan stok (Admin)',
      'GET    /api/persediaan/:id/riwayat': 'Riwayat perubahan stok per produk (Admin)',
      'PUT    /api/persediaan/:id': 'Catat penyesuaian stok (Admin)',
      'GET    /api/pelanggan': 'Ambil daftar pelanggan',
      'GET    /api/pelanggan/:id': 'Ambil detail pelanggan',
      'POST   /api/pelanggan': 'Buat pelanggan',
      'PUT    /api/pelanggan/:id': 'Perbarui pelanggan',
      'DELETE /api/pelanggan/:id': 'Hapus pelanggan tanpa riwayat penjualan',
      'GET    /api/penjualan': 'Ambil daftar transaksi',
      'GET    /api/penjualan/:id': 'Ambil detail transaksi',
      'POST   /api/penjualan/checkout-langsung': 'Checkout pesanan langsung kasir',
      'PATCH  /api/penjualan/:id/status': 'Batalkan transaksi (Admin)',
      'GET    /api/pesanan-sementara': 'Daftar draft milik SPG atau antrean kasir',
      'POST   /api/pesanan-sementara': 'Buat draft pesanan',
      'GET    /api/pesanan-sementara/:id': 'Lihat draft dan detailnya',
      'PUT    /api/pesanan-sementara/:id/kirim': 'Kirim draft ke antrean kasir',
      'PUT    /api/pesanan-sementara/:id/klaim': 'Klaim draft untuk kasir',
      'PUT    /api/pesanan-sementara/:id/lepas': 'Kembalikan draft ke antrean kasir',
      'GET    /api/pesanan-sementara/:id/validasi': 'Validasi harga dan stok terkini',
      'POST   /api/pesanan-sementara/:id/checkout': 'Selesaikan pembayaran dan buat penjualan',
    },
  });
});

/* Routes */
app.use('/api/auth', authRoutes);
app.use('/api/pengguna', userRoutes);
app.use('/api/produk', productRoutes);
app.use('/api/persediaan', inventoryRoutes);
app.use('/api/pelanggan', customerRoutes);
app.use('/api/penjualan', salesRoutes);
app.use('/api/pesanan-sementara', orderRoutes);
app.use('/api/notifikasi', notificationRoutes);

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
