require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { db, initializeDatabase } = require('./src/config/database');
const { dbGet } = require('./src/middlewares_helpers/sqlite3_helpers');
const testRoutes = require('./src/routes/test');
const productRoutes = require('./src/routes/productRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

/* Middleware */
app.use(cors());
app.use(express.json());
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
      'GET    /api/products':      'Ambil semua produk',
      'GET    /api/products/:id':  'Ambil produk by id',
      'POST   /api/products':      'Buat produk baru',
      'PUT    /api/products/:id':  'Update produk',
      'DELETE /api/products/:id':  'Hapus produk',
    },
  });
});

/* Routes */
app.use('/api/test', testRoutes)
app.use('/api/products', productRoutes);

/* 404 */
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Endpoint tidak ditemukan' });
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
    message: status < 500 ? 'Permintaan tidak valid' : 'Terjadi kesalahan pada server',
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
