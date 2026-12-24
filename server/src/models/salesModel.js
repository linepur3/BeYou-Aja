const { randomUUID } = require('crypto');
const { dbRun, dbGet, dbAll } = require('../helpers/sqlite3_helpers');

const saleColumns = `
  id_penjualan, no_penjualan, id_pelanggan, id_kasir, tanggal_penjualan,
  metode_bayar, status, total_penjualan, jumlah_bayar
`;

const detailColumns = `
  id_detail, id_penjualan, id_produk, qty, harga_satuan, subtotal
`;

const getSaleDetails = async (idPenjualan) => {
  return dbAll(
    `SELECT ${detailColumns}
     FROM penjualan_detail
     WHERE id_penjualan = ?
     ORDER BY rowid ASC`,
    [idPenjualan]
  );
};

const findSaleById = async (idPenjualan) => {
  const sale = await dbGet(
    `SELECT ${saleColumns}
     FROM penjualan
     WHERE id_penjualan = ?`,
    [idPenjualan]
  );
  if (!sale) return null;

  return {
    ...sale,
    detail: await getSaleDetails(idPenjualan),
  };
};

const findAllSales = async () => {
  return dbAll(
    `SELECT ${saleColumns}
     FROM penjualan
     ORDER BY datetime(tanggal_penjualan) DESC, no_penjualan DESC`
  );
};

const findCustomerById = async (idPelanggan) => {
  return dbGet(
    `SELECT id_pelanggan, nama_pelanggan, no_telepon, alamat
     FROM pelanggan
     WHERE id_pelanggan = ?`,
    [idPelanggan]
  );
};

const findProductsByIds = async (ids) => {
  if (!ids.length) return [];
  const placeholders = ids.map(() => '?').join(', ');
  return dbAll(
    `SELECT id_produk, sku, nama_produk, kategori, warna, ukuran, harga_jual, stok, is_aktif
     FROM produk
     WHERE id_produk IN (${placeholders})`,
    ids
  );
};

const findLatestSaleNumber = async () => {
  const row = await dbGet(
    `SELECT no_penjualan
     FROM penjualan
     WHERE no_penjualan GLOB 'PJ-[0-9]*'
     ORDER BY CAST(SUBSTR(no_penjualan, 4) AS INTEGER) DESC
     LIMIT 1`
  );
  return row?.no_penjualan ?? null;
};

const createCashierSale = async ({ cashierId, customerId, method, paid, expectedTotal, lines }) => {
  await dbRun('BEGIN IMMEDIATE');
  try {
    const customer = await findCustomerById(customerId);
    if (!customer) {
      await dbRun('ROLLBACK');
      return { type: 'customer_not_found' };
    }

    const productIds = lines.map((line) => line.id_produk);
    const products = await findProductsByIds(productIds);
    if (products.length !== productIds.length) {
      const existingIds = new Set(products.map((product) => product.id_produk));
      const missing = productIds.filter((id) => !existingIds.has(id));
      await dbRun('ROLLBACK');
      return { type: 'products_not_found', products: missing };
    }

    const productsById = new Map(products.map((product) => [product.id_produk, product]));
    const inactive = products.filter((product) => !product.is_aktif);
    if (inactive.length) {
      await dbRun('ROLLBACK');
      return { type: 'products_inactive', products: inactive.map((product) => product.id_produk) };
    }

    const insufficient = lines
      .filter((line) => productsById.get(line.id_produk).stok < line.qty)
      .map((line) => ({
        id_produk: line.id_produk,
        stok_tersedia: productsById.get(line.id_produk).stok,
        qty_diminta: line.qty,
      }));
    if (insufficient.length) {
      await dbRun('ROLLBACK');
      return { type: 'insufficient_stock', issues: insufficient };
    }

    const total = lines.reduce(
      (sum, line) => sum + line.qty * productsById.get(line.id_produk).harga_jual,
      0,
    );
    if (!Number.isSafeInteger(total)) {
      await dbRun('ROLLBACK');
      return { type: 'total_overflow' };
    }
    if (expectedTotal !== total) {
      await dbRun('ROLLBACK');
      return { type: 'price_changed', total };
    }
    if (method === 'Tunai' ? paid < total : paid !== total) {
      await dbRun('ROLLBACK');
      return { type: 'invalid_payment', total };
    }

    const saleId = randomUUID();
    const latestNumber = await findLatestSaleNumber();
    const latestSequence = latestNumber ? Number(latestNumber.slice(3)) : 0;
    const saleNumber = `PJ-${String(Number.isFinite(latestSequence) ? latestSequence + 1 : 1).padStart(5, '0')}`;
    const date = new Date().toISOString();
    await dbRun(
      `INSERT INTO penjualan
       (id_penjualan, no_penjualan, id_pelanggan, id_kasir, tanggal_penjualan,
        metode_bayar, status, total_penjualan, jumlah_bayar)
       VALUES (?, ?, ?, ?, ?, ?, 'Selesai', ?, ?)`,
      [saleId, saleNumber, customerId, cashierId, date, method, total, paid],
    );

    for (const line of lines) {
      const product = productsById.get(line.id_produk);
      const stockUpdate = await dbRun(
        `UPDATE produk SET stok = stok - ?
         WHERE id_produk = ? AND stok >= ? AND is_aktif = 1`,
        [line.qty, line.id_produk, line.qty],
      );
      if (stockUpdate.changes !== 1) {
        throw Object.assign(new Error('STOCK_CHANGED'), { code: 'STOCK_CHANGED' });
      }

      await dbRun(
        `INSERT INTO penjualan_detail
         (id_detail, id_penjualan, id_produk, qty, harga_satuan, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [randomUUID(), saleId, line.id_produk, line.qty, product.harga_jual, line.qty * product.harga_jual],
      );
      await dbRun(
        `INSERT INTO riwayat_stok
         (id_riwayat, id_produk, id_penjualan, id_pengguna, jenis,
          qty_perubahan, stok_sebelum, stok_sesudah, keterangan)
         VALUES (?, ?, ?, ?, 'PENJUALAN', ?, ?, ?, ?)`,
        [
          randomUUID(),
          line.id_produk,
          saleId,
          cashierId,
          -line.qty,
          product.stok,
          product.stok - line.qty,
          `Checkout langsung kasir ${saleNumber}`,
        ],
      );
    }

    await dbRun('COMMIT');
    return { type: 'ok', sale: await findSaleById(saleId) };
  } catch (error) {
    await dbRun('ROLLBACK').catch(() => {});
    throw error;
  }
};

const createSale = async ({
  noPenjualan,
  idPelanggan,
  tanggalPenjualan,
  metodeBayar,
  status,
  jumlahBayar,
  lines,
  productsById,
}) => {
  const idPenjualan = randomUUID();
  const totalPenjualan = lines.reduce(
    (sum, line) => sum + line.qty * productsById.get(line.id_produk).harga_jual,
    0
  );

  await dbRun('BEGIN IMMEDIATE');
  try {
    await dbRun(
      `INSERT INTO penjualan
        (id_penjualan, no_penjualan, id_pelanggan, tanggal_penjualan,
         metode_bayar, status, total_penjualan, jumlah_bayar)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        idPenjualan,
        noPenjualan,
        idPelanggan,
        tanggalPenjualan,
        metodeBayar,
        status,
        totalPenjualan,
        jumlahBayar,
      ]
    );

    for (const line of lines) {
      const product = productsById.get(line.id_produk);
      const subtotal = line.qty * product.harga_jual;
      await dbRun(
        `INSERT INTO penjualan_detail
          (id_detail, id_penjualan, id_produk, qty, harga_satuan, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          idPenjualan,
          line.id_produk,
          line.qty,
          product.harga_jual,
          subtotal,
        ]
      );

      const stockUpdate = await dbRun(
        `UPDATE produk
         SET stok = stok - ?
         WHERE id_produk = ? AND stok >= ? AND is_aktif = 1`,
        [line.qty, line.id_produk, line.qty]
      );

      if (stockUpdate.changes !== 1) {
        throw Object.assign(new Error('STOCK_CHANGED'), {
          code: 'STOCK_CHANGED',
          id_produk: line.id_produk,
        });
      }
    }

    await dbRun('COMMIT');
  } catch (error) {
    try {
      await dbRun('ROLLBACK');
    } catch (rollbackError) {
      console.error('[createSale] rollback failed', rollbackError);
    }
    throw error;
  }

  return findSaleById(idPenjualan);
};

/**
 * Update status and, when completing a pending cash sale, add the received
 * payment in the same SQLite transaction. The immediate transaction prevents
 * two concurrent completion requests from adding the same payment twice.
 */
const updateSaleStatus = async (idPenjualan, nextStatus, additionalPayment = 0, actorId = null) => {
  await dbRun('BEGIN IMMEDIATE');
  try {
    const sale = await dbGet(
      `SELECT ${saleColumns}
       FROM penjualan
       WHERE id_penjualan = ?`,
      [idPenjualan]
    );

    if (!sale) {
      await dbRun('ROLLBACK');
      return { type: 'not_found' };
    }

    // Repeated requests for the current status are no-ops. This is important
    // for retries after a client timeout: payment must not be added twice.
    if (sale.status === nextStatus) {
      await dbRun('COMMIT');
      return { type: 'unchanged', sale: await findSaleById(idPenjualan) };
    }

    const allowedTransitions = {
      Tertunda: ['Selesai', 'Dibatalkan'],
      Selesai: ['Dibatalkan'],
      Dibatalkan: [],
    };

    if (!allowedTransitions[sale.status]?.includes(nextStatus)) {
      await dbRun('ROLLBACK');
      return {
        type: 'invalid_transition',
        from: sale.status,
        to: nextStatus,
      };
    }

    if (nextStatus === 'Selesai') {
      if (sale.metode_bayar !== 'Tunai') {
        await dbRun('ROLLBACK');
        return { type: 'invalid_payment_method' };
      }

      if (!Number.isInteger(additionalPayment) || additionalPayment < 0) {
        await dbRun('ROLLBACK');
        return { type: 'payment_insufficient', amountDue: sale.total_penjualan - sale.jumlah_bayar };
      }

      const updatedPaid = sale.jumlah_bayar + additionalPayment;
      if (updatedPaid < sale.total_penjualan) {
        await dbRun('ROLLBACK');
        return {
          type: 'payment_insufficient',
          amountDue: sale.total_penjualan - sale.jumlah_bayar,
        };
      }

      // Persist the additional payment and status together, atomically.
      await dbRun(
        `UPDATE penjualan
         SET status = ?, jumlah_bayar = ?
         WHERE id_penjualan = ?`,
        [nextStatus, updatedPaid, idPenjualan]
      );
    } else {
      if (nextStatus === 'Dibatalkan') {
        const details = await getSaleDetails(idPenjualan);
        for (const detail of details) {
          const product = await dbGet('SELECT stok FROM produk WHERE id_produk = ?', [detail.id_produk]);
          if (!product) {
            throw Object.assign(new Error('PRODUCT_NOT_FOUND_FOR_RESTORE'), {
              code: 'PRODUCT_NOT_FOUND_FOR_RESTORE',
              id_produk: detail.id_produk,
            });
          }
          const result = await dbRun(
            `UPDATE produk
             SET stok = stok + ?
             WHERE id_produk = ?`,
            [detail.qty, detail.id_produk]
          );

          if (result.changes !== 1) {
            throw Object.assign(new Error('PRODUCT_NOT_FOUND_FOR_RESTORE'), {
              code: 'PRODUCT_NOT_FOUND_FOR_RESTORE',
              id_produk: detail.id_produk,
            });
          }
          await dbRun(
            `INSERT INTO riwayat_stok
             (id_riwayat, id_produk, id_penjualan, id_pengguna, jenis, qty_perubahan,
              stok_sebelum, stok_sesudah, keterangan)
             VALUES (?, ?, ?, ?, 'PEMBATALAN', ?, ?, ?, ?)`,
            [randomUUID(), detail.id_produk, idPenjualan, actorId, detail.qty,
              product.stok, product.stok + detail.qty, `Pembatalan transaksi ${sale.no_penjualan}`],
          );
        }
      }

      await dbRun(
        `UPDATE penjualan SET status = ? WHERE id_penjualan = ?`,
        [nextStatus, idPenjualan]
      );
    }

    await dbRun('COMMIT');
    return { type: 'updated', sale: await findSaleById(idPenjualan) };
  } catch (error) {
    try {
      await dbRun('ROLLBACK');
    } catch (rollbackError) {
      console.error('[updateSaleStatus] rollback failed', rollbackError);
    }
    throw error;
  }
};

module.exports = {
  findAllSales,
  findSaleById,
  findCustomerById,
  findProductsByIds,
  findLatestSaleNumber,
  createCashierSale,
  createSale,
  updateSaleStatus,
};
