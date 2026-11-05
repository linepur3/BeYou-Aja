const { randomUUID } = require('crypto');
const { dbRun, dbGet, dbAll } = require('../middlewares_helpers/sqlite3_helpers');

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
    ['stok', 'stok', (value) => value],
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

module.exports = {
  findAllProducts,
  findProductById,
  createProduct,
  updateProduct,
  updateProductStatus,
  deleteProduct,
};