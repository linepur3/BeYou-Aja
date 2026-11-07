const { randomUUID } = require('crypto');
const { dbRun, dbGet, dbAll } = require('../middlewares_helpers/sqlite3_helpers');

const customerColumns = `
  id_pelanggan, nama_pelanggan, no_telepon, alamat
`;

const findAllCustomers = async ({ page, limit, q }) => {
  const conditions = [];
  const values = [];

  if (q) {
    conditions.push('(nama_pelanggan LIKE ? OR no_telepon LIKE ?)');
    const search = `%${q}%`;
    values.push(search, search);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRow = await dbGet(
    `SELECT COUNT(*) AS total FROM pelanggan ${where}`,
    values
  );
  const rows = await dbAll(
    `SELECT ${customerColumns} FROM pelanggan ${where}
     ORDER BY nama_pelanggan COLLATE NOCASE ASC, id_pelanggan ASC
     LIMIT ? OFFSET ?`,
    [...values, limit, (page - 1) * limit]
  );

  return { customers: rows, total: countRow.total };
};

const findCustomerById = async (id) => {
  return dbGet(
    `SELECT ${customerColumns} FROM pelanggan WHERE id_pelanggan = ?`,
    [id]
  );
};

const createCustomer = async (body) => {
  const id = randomUUID();
  await dbRun(
    `INSERT INTO pelanggan
      (id_pelanggan, nama_pelanggan, no_telepon, alamat)
     VALUES (?, ?, ?, ?)`,
    [
      id,
      body.nama_pelanggan.trim(),
      body.no_telepon ?? null,
      body.alamat ?? null,
    ]
  );
  return findCustomerById(id);
};

const hasSales = async (id) => {
  const row = await dbGet(
    'SELECT 1 AS linked FROM penjualan WHERE id_pelanggan = ? LIMIT 1',
    [id]
  );
  return Boolean(row);
};

const deleteCustomer = async (id) => {
  const result = await dbRun(
    'DELETE FROM pelanggan WHERE id_pelanggan = ?',
    [id]
  );
  return result.changes > 0;
};

const updateCustomer = async (id, body) => {
  const fields = [
    ['nama_pelanggan', 'nama_pelanggan', (value) => value.trim()],
    ['no_telepon', 'no_telepon', (value) => value],
    ['alamat', 'alamat', (value) => value],
  ].filter(([key]) => Object.hasOwn(body, key));

  if (!fields.length) return null;

  const assignments = fields.map(([column]) => `${column} = ?`).join(', ');
  const values = fields.map(([key, , transform]) => transform(body[key]));
  const result = await dbRun(
    `UPDATE pelanggan SET ${assignments} WHERE id_pelanggan = ?`,
    [...values, id]
  );

  return result.changes ? findCustomerById(id) : null;
};

module.exports = {
  findAllCustomers,
  findCustomerById,
  createCustomer,
  updateCustomer,
  hasSales,
  deleteCustomer,
};
