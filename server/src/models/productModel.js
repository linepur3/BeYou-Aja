const { randomUUID } = require('crypto');
const { dbRun, dbGet, dbAll } = require('../helpers/sqlite3_helpers');

const productColumns = `
  id_produk, sku, nama_produk, kategori, warna, ukuran, gambar_url,
  harga_jual, stok, is_aktif
`;

const toProduct = (row) =>
  row ? { ...row, is_aktif: Boolean(row.is_aktif) } : null;

const findAllProducts = async ({ filters, page, limit }) => {
  const conditions = [];
  const values = [];

  if (filters.q) {
    conditions.push(
      '(sku LIKE ? OR nama_produk LIKE ? OR kategori LIKE ? OR warna LIKE ? OR ukuran LIKE ?)'
    );
    const search = `%${filters.q}%`;
    values.push(search, search, search, search, search);
  }
  for (const field of ['kategori', 'warna', 'ukuran']) {
    if (filters[field]) {
      conditions.push(`${field} = ?`);
      values.push(filters[field]);
    }
  }
  if (filters.status) {
    conditions.push('is_aktif = ?');
    values.push(filters.status === 'aktif' ? 1 : 0);
  }
  if (filters.stok) {
    conditions.push(filters.stok === 'tersedia' ? 'stok > 0' : 'stok = 0');
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRows = await dbGet(
    `SELECT COUNT(*) AS total FROM produk ${where}`,
    values
  );
  const rows = await dbAll(
    `SELECT ${productColumns} FROM produk ${where}
     ORDER BY nama_produk COLLATE NOCASE ASC, id_produk ASC
     LIMIT ? OFFSET ?`,
    [...values, limit, (page - 1) * limit]
  );

  return { products: rows.map(toProduct), total: countRows.total };
};

const findProductById = async (id) => {
  const row = await dbGet(
    `SELECT ${productColumns} FROM produk WHERE id_produk = ?`,
    [id]
  );
  return toProduct(row);
};

const createProduct = async (body) => {
  const id = randomUUID();
  await dbRun(
    `INSERT INTO produk
      (id_produk, sku, nama_produk, kategori, warna, ukuran, gambar_url,
       harga_jual, stok)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      body.sku.trim(),
      body.nama_produk.trim(),
      body.kategori.trim(),
      body.warna.trim(),
      body.ukuran.trim(),
      body.gambar_url ?? null,
      body.harga_jual,
      body.stok,
    ]
  );
  return findProductById(id);
};

const updateProduct = async (id, body) => {
  const fields = [
    ['sku', 'sku', (value) => value.trim()],
    ['nama_produk', 'nama_produk', (value) => value.trim()],
    ['kategori', 'kategori', (value) => value.trim()],
    ['warna', 'warna', (value) => value.trim()],
    ['ukuran', 'ukuran', (value) => value.trim()],
    ['gambar_url', 'gambar_url', (value) => value],
    ['harga_jual', 'harga_jual', (value) => value],
  ].filter(([key]) => Object.hasOwn(body, key));

  if (!fields.length) return null;

  const assignments = fields.map(([column]) => `${column} = ?`).join(', ');
  const values = fields.map(([key, , transform]) => transform(body[key]));
  const result = await dbRun(
    `UPDATE produk SET ${assignments} WHERE id_produk = ?`,
    [...values, id]
  );

  return result.changes ? findProductById(id) : null;
};

const updateProductStatus = async (id, isActive) => {
  const result = await dbRun(
    'UPDATE produk SET is_aktif = ? WHERE id_produk = ?',
    [isActive ? 1 : 0, id]
  );
  return result.changes ? findProductById(id) : null;
};

const deleteProduct = async (id) => {
  const result = await dbRun(
    'DELETE FROM produk WHERE id_produk = ?',
    [id]
  );
  return result.changes > 0;
};

const adjustStock = async (id, stokBaru, userId, keterangan) => {
  await dbRun('BEGIN IMMEDIATE');
  try {
    const product = await findProductById(id);
    if (!product) { await dbRun('ROLLBACK'); return null; }
    if (product.stok === stokBaru) { await dbRun('ROLLBACK'); return { unchanged: true, product }; }
    const delta = stokBaru - product.stok;
    await dbRun('UPDATE produk SET stok = ? WHERE id_produk = ?', [stokBaru, id]);
    await dbRun(`INSERT INTO riwayat_stok
      (id_riwayat, id_produk, id_pengguna, jenis, qty_perubahan, stok_sebelum, stok_sesudah, keterangan)
      VALUES (?, ?, ?, 'PENYESUAIAN', ?, ?, ?, ?)`,
    [randomUUID(), id, userId, delta, product.stok, stokBaru, keterangan || 'Penyesuaian stok Admin']);
    await dbRun('COMMIT');
    return { product: await findProductById(id) };
  } catch (error) {
    await dbRun('ROLLBACK');
    throw error;
  }
};

const getStockHistory = async () => dbAll(`SELECT r.id_riwayat, r.jenis, r.qty_perubahan,
  r.stok_sebelum, r.stok_sesudah, r.keterangan, r.waktu,
  r.id_penjualan, s.no_penjualan,
  p.id_produk, p.sku, p.nama_produk, u.nama_lengkap AS nama_pengguna
  FROM riwayat_stok r JOIN produk p ON p.id_produk = r.id_produk
  LEFT JOIN penjualan s ON s.id_penjualan = r.id_penjualan
  LEFT JOIN pengguna u ON u.id_pengguna = r.id_pengguna ORDER BY r.waktu DESC LIMIT 300`);

const getProductStockHistory = async (productId) => dbAll(`SELECT r.id_riwayat, r.jenis, r.qty_perubahan,
  r.stok_sebelum, r.stok_sesudah, r.keterangan, r.waktu,
  r.id_penjualan, s.no_penjualan, u.nama_lengkap AS nama_pengguna
  FROM riwayat_stok r
  LEFT JOIN penjualan s ON s.id_penjualan = r.id_penjualan
  LEFT JOIN pengguna u ON u.id_pengguna = r.id_pengguna
  WHERE r.id_produk = ? ORDER BY r.waktu DESC, r.rowid DESC`, [productId]);

module.exports = {
  findAllProducts,
  findProductById,
  createProduct,
  updateProduct,
  updateProductStatus,
  deleteProduct,
  adjustStock,
  getStockHistory,
  getProductStockHistory,
};
