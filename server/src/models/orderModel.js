const { randomUUID } = require('crypto');
const { dbRun, dbGet, dbAll } = require('../helpers/sqlite3_helpers');

const detailQuery = `
  SELECT d.id_detail_sementara, d.id_pesanan_sementara, d.id_produk, d.qty,
         d.harga_satuan_draft, p.sku, p.nama_produk, p.kategori, p.warna,
         p.ukuran, p.harga_jual, p.stok, p.is_aktif, p.gambar_url
  FROM pesanan_sementara_detail d
  JOIN produk p ON p.id_produk = d.id_produk
  WHERE d.id_pesanan_sementara = ?
  ORDER BY p.nama_produk COLLATE NOCASE, p.sku
`;

const getDraftDetails = (id) => dbAll(detailQuery, [id]);

const findDraftById = async (id) => {
  const draft = await dbGet(
    `SELECT ps.*, p.nama_pelanggan, p.no_telepon,
            spg.nama_lengkap AS nama_spg, kasir.nama_lengkap AS nama_kasir
     FROM pesanan_sementara ps
     LEFT JOIN pelanggan p ON p.id_pelanggan = ps.id_pelanggan
     JOIN pengguna spg ON spg.id_pengguna = ps.id_pengguna_spg
     LEFT JOIN pengguna kasir ON kasir.id_pengguna = ps.id_kasir
     WHERE ps.id_pesanan_sementara = ?`,
    [id],
  );
  if (!draft) return null;
  const detail = (await getDraftDetails(id)).map((line) => ({
    ...line,
    is_aktif: Boolean(line.is_aktif),
  }));
  const total = detail.reduce((sum, line) => sum + line.qty * line.harga_satuan_draft, 0);
  return { ...draft, detail, total_draft: total };
};

const findDrafts = async ({ role, userId, status }) => {
  const conditions = [];
  const values = [];
  if (role === 'SPG') {
    conditions.push('ps.id_pengguna_spg = ?');
    values.push(userId);
  } else if (role === 'KASIR') {
    if (status === 'DIPROSES_KASIR') {
      conditions.push("ps.status = 'DIPROSES_KASIR' AND ps.id_kasir = ?");
      values.push(userId);
    } else if (status === 'MENUNGGU_KASIR') {
      conditions.push("ps.status = 'MENUNGGU_KASIR'");
    } else {
      conditions.push("(ps.status = 'MENUNGGU_KASIR' OR (ps.status = 'DIPROSES_KASIR' AND ps.id_kasir = ?))");
      values.push(userId);
    }
  }
  if (status) {
    conditions.push('ps.status = ?');
    values.push(status);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await dbAll(
    `SELECT ps.id_pesanan_sementara, ps.id_pelanggan, ps.id_pengguna_spg,
            ps.id_kasir, ps.catatan, ps.status, ps.alasan_batal,
            ps.dibuat_pada, ps.diubah_pada, p.nama_pelanggan,
            spg.nama_lengkap AS nama_spg, kasir.nama_lengkap AS nama_kasir
     FROM pesanan_sementara ps
     LEFT JOIN pelanggan p ON p.id_pelanggan = ps.id_pelanggan
     JOIN pengguna spg ON spg.id_pengguna = ps.id_pengguna_spg
     LEFT JOIN pengguna kasir ON kasir.id_pengguna = ps.id_kasir
     ${where}
     ORDER BY CASE ps.status WHEN 'MENUNGGU_KASIR' THEN 0 WHEN 'DIPROSES_KASIR' THEN 1 ELSE 2 END,
              datetime(ps.dibuat_pada) DESC`,
    values,
  );
  const ids = rows.map((row) => row.id_pesanan_sementara);
  if (!ids.length) return [];
  const lines = await dbAll(
    `SELECT d.id_pesanan_sementara, d.qty, d.harga_satuan_draft,
            p.harga_jual, p.stok, p.is_aktif
     FROM pesanan_sementara_detail d
     JOIN produk p ON p.id_produk = d.id_produk
     WHERE d.id_pesanan_sementara IN (${ids.map(() => '?').join(',')})`,
    ids,
  );
  const totals = new Map();
  for (const line of lines) {
    const total = totals.get(line.id_pesanan_sementara) ?? { draft: 0, current: 0, issues: 0, items: 0 };
    total.items += 1;
    total.draft += line.qty * line.harga_satuan_draft;
    total.current += line.qty * line.harga_jual;
    if (!line.is_aktif || line.stok < line.qty) total.issues += 1;
    totals.set(line.id_pesanan_sementara, total);
  }
  return rows.map((row) => ({
    ...row,
    jumlah_produk: totals.get(row.id_pesanan_sementara)?.items ?? 0,
    total_draft: totals.get(row.id_pesanan_sementara)?.draft ?? 0,
    total_sekarang: totals.get(row.id_pesanan_sementara)?.current ?? 0,
    jumlah_masalah_validasi: totals.get(row.id_pesanan_sementara)?.issues ?? 0,
  }));
};

const ensureDraftEditable = async (id, actor) => {
  const draft = await dbGet('SELECT * FROM pesanan_sementara WHERE id_pesanan_sementara = ?', [id]);
  if (!draft) return { type: 'not_found' };
  if (actor.role !== 'ADMIN' && (actor.role !== 'SPG' || draft.id_pengguna_spg !== actor.id)) {
    return { type: 'forbidden' };
  }
  if (!['DRAFT', 'MENUNGGU_KASIR'].includes(draft.status)) return { type: 'invalid_status', status: draft.status };
  return { type: 'ok', draft };
};

const deleteDraft = async (id, actor) => {
  const allowedStatuses = actor.role === 'SPG'
    ? "'DRAFT', 'MENUNGGU_KASIR', 'DIPROSES_KASIR', 'DIBATALKAN'"
    : "'DRAFT', 'DIBATALKAN'";
  const ownerClause = actor.role === 'ADMIN' ? '' : ' AND id_pengguna_spg = ?';
  const values = actor.role === 'ADMIN' ? [id] : [id, actor.id];
  const result = await dbRun(
    `DELETE FROM pesanan_sementara
     WHERE id_pesanan_sementara = ?${ownerClause}
       AND status IN (${allowedStatuses})`,
    values,
  );
  return result.changes > 0;
};

const createDraft = async ({ idPelanggan, catatan, items, userId }) => {
  const id = randomUUID();
  await dbRun('BEGIN IMMEDIATE');
  try {
    await dbRun(
      `INSERT INTO pesanan_sementara
       (id_pesanan_sementara, id_pelanggan, id_pengguna_spg, catatan)
       VALUES (?, ?, ?, ?)`,
      [id, idPelanggan ?? null, userId, catatan ?? null],
    );
    for (const item of items) {
      const product = await dbGet(
        'SELECT harga_jual, is_aktif FROM produk WHERE id_produk = ?',
        [item.id_produk],
      );
      if (!product) throw Object.assign(new Error('PRODUCT_NOT_FOUND'), { code: 'PRODUCT_NOT_FOUND', id_produk: item.id_produk });
      if (!product.is_aktif) throw Object.assign(new Error('PRODUCT_INACTIVE'), { code: 'PRODUCT_INACTIVE', id_produk: item.id_produk });
      await dbRun(
        `INSERT INTO pesanan_sementara_detail
         (id_detail_sementara, id_pesanan_sementara, id_produk, qty, harga_satuan_draft)
         VALUES (?, ?, ?, ?, ?)`,
        [randomUUID(), id, item.id_produk, item.qty, product.harga_jual],
      );
    }
    await dbRun('COMMIT');
  } catch (error) {
    await dbRun('ROLLBACK').catch(() => {});
    throw error;
  }
  return findDraftById(id);
};

const updateDraft = async (id, body, actor) => {
  const fields = [];
  const values = [];
  if (Object.hasOwn(body, 'id_pelanggan')) {
    fields.push('id_pelanggan = ?');
    values.push(body.id_pelanggan || null);
  }
  if (Object.hasOwn(body, 'catatan')) {
    fields.push('catatan = ?');
    values.push(body.catatan || null);
  }
  fields.push("diubah_pada = datetime('now')");
  return dbRun(
    `UPDATE pesanan_sementara SET ${fields.join(', ')}
     WHERE id_pesanan_sementara = ? AND status IN ('DRAFT', 'MENUNGGU_KASIR')
       AND (? = 'ADMIN' OR id_pengguna_spg = ?)`,
    [...values, id, actor.role, actor.id],
  );
};

const addDraftItem = async (id, { id_produk: productId, qty }, actor) => {
  const product = await dbGet('SELECT harga_jual, stok, is_aktif FROM produk WHERE id_produk = ?', [productId]);
  if (!product) return { type: 'product_not_found' };
  if (!product.is_aktif) return { type: 'product_inactive' };
  const existing = await dbGet('SELECT qty FROM pesanan_sementara_detail WHERE id_pesanan_sementara = ? AND id_produk = ?', [id, productId]);
  if ((existing?.qty ?? 0) + qty > product.stok) return { type: 'insufficient_stock', available: product.stok, current: existing?.qty ?? 0 };
  const result = await dbRun(
    `INSERT INTO pesanan_sementara_detail
     (id_detail_sementara, id_pesanan_sementara, id_produk, qty, harga_satuan_draft)
     SELECT ?, ?, ?, ?, ? WHERE EXISTS (
       SELECT 1 FROM pesanan_sementara
       WHERE id_pesanan_sementara = ? AND status IN ('DRAFT', 'MENUNGGU_KASIR')
         AND (? = 'ADMIN' OR id_pengguna_spg = ?)
     )
     ON CONFLICT(id_pesanan_sementara, id_produk) DO UPDATE SET qty = qty + excluded.qty`,
    [randomUUID(), id, productId, qty, product.harga_jual, id, actor.role, actor.id],
  );
  if (!result.changes) return { type: 'not_editable' };
  await dbRun("UPDATE pesanan_sementara SET diubah_pada = datetime('now') WHERE id_pesanan_sementara = ?", [id]);
  return { type: 'ok', draft: await findDraftById(id) };
};

const updateDraftItem = async (id, detailId, qty, actor) => {
  const line = await dbGet(`SELECT d.id_produk, d.qty AS current_qty, p.stok FROM pesanan_sementara_detail d JOIN produk p ON p.id_produk = d.id_produk WHERE d.id_detail_sementara = ? AND d.id_pesanan_sementara = ?`, [detailId, id]);
  if (!line) return null;
  if (qty > line.stok) throw Object.assign(new Error('INSUFFICIENT_STOCK'), { code: 'INSUFFICIENT_STOCK', available: line.stok });
  const result = await dbRun(
    `UPDATE pesanan_sementara_detail SET qty = ?
     WHERE id_detail_sementara = ? AND id_pesanan_sementara = ? AND EXISTS (
       SELECT 1 FROM pesanan_sementara
       WHERE id_pesanan_sementara = ? AND status IN ('DRAFT', 'MENUNGGU_KASIR')
         AND (? = 'ADMIN' OR id_pengguna_spg = ?)
     )`,
    [qty, detailId, id, id, actor.role, actor.id],
  );
  if (!result.changes) return null;
  await dbRun("UPDATE pesanan_sementara SET diubah_pada = datetime('now') WHERE id_pesanan_sementara = ?", [id]);
  return findDraftById(id);
};

const deleteDraftItem = async (id, detailId, actor) => {
  const result = await dbRun(
    `DELETE FROM pesanan_sementara_detail WHERE id_detail_sementara = ? AND id_pesanan_sementara = ? AND EXISTS (
       SELECT 1 FROM pesanan_sementara
       WHERE id_pesanan_sementara = ? AND status IN ('DRAFT', 'MENUNGGU_KASIR')
         AND (? = 'ADMIN' OR id_pengguna_spg = ?)
     )`,
    [detailId, id, id, actor.role, actor.id],
  );
  if (!result.changes) return null;
  await dbRun("UPDATE pesanan_sementara SET diubah_pada = datetime('now') WHERE id_pesanan_sementara = ?", [id]);
  return findDraftById(id);
};

const sendDraft = async (id) => {
  await dbRun('BEGIN IMMEDIATE');
  try {
    const draft = await dbGet('SELECT status, id_pelanggan FROM pesanan_sementara WHERE id_pesanan_sementara = ?', [id]);
    if (!draft) { await dbRun('ROLLBACK'); return { type: 'not_found' }; }
    if (draft.status !== 'DRAFT') { await dbRun('ROLLBACK'); return { type: 'invalid_status', status: draft.status }; }
    if (!draft.id_pelanggan) { await dbRun('ROLLBACK'); return { type: 'missing_customer' }; }
    const count = await dbGet('SELECT COUNT(*) AS count FROM pesanan_sementara_detail WHERE id_pesanan_sementara = ?', [id]);
    if (count.count < 1) { await dbRun('ROLLBACK'); return { type: 'empty' }; }
    const stockIssue = await dbGet(`SELECT p.nama_produk, p.stok, d.qty FROM pesanan_sementara_detail d JOIN produk p ON p.id_produk = d.id_produk WHERE d.id_pesanan_sementara = ? AND (p.is_aktif = 0 OR p.stok < d.qty) LIMIT 1`, [id]);
    if (stockIssue) { await dbRun('ROLLBACK'); return { type: 'insufficient_stock', product: stockIssue.nama_produk, available: stockIssue.stok, requested: stockIssue.qty }; }
    await dbRun("UPDATE pesanan_sementara SET status = 'MENUNGGU_KASIR', diubah_pada = datetime('now') WHERE id_pesanan_sementara = ?", [id]);
    await dbRun('COMMIT');
  } catch (error) {
    await dbRun('ROLLBACK').catch(() => {});
    throw error;
  }
  return { type: 'ok', draft: await findDraftById(id) };
};

const claimDraft = async (id, cashierId) => {
  await dbRun('BEGIN IMMEDIATE');
  try {
    const result = await dbRun(
      `UPDATE pesanan_sementara
       SET status = 'DIPROSES_KASIR', id_kasir = ?, diubah_pada = datetime('now')
       WHERE id_pesanan_sementara = ? AND status = 'MENUNGGU_KASIR'`,
      [cashierId, id],
    );
    if (!result.changes) {
      const draft = await dbGet('SELECT status FROM pesanan_sementara WHERE id_pesanan_sementara = ?', [id]);
      await dbRun('ROLLBACK');
      return draft ? { type: 'invalid_status', status: draft.status } : { type: 'not_found' };
    }
    await dbRun('COMMIT');
  } catch (error) {
    await dbRun('ROLLBACK').catch(() => {});
    throw error;
  }
  return { type: 'ok', draft: await findDraftById(id) };
};

const releaseDraft = async (id, cashierId) => {
  await dbRun('BEGIN IMMEDIATE');
  try {
    const result = await dbRun(
      `UPDATE pesanan_sementara
       SET status = 'MENUNGGU_KASIR', id_kasir = NULL, diubah_pada = datetime('now')
       WHERE id_pesanan_sementara = ? AND status = 'DIPROSES_KASIR' AND id_kasir = ?`,
      [id, cashierId],
    );
    if (!result.changes) {
      const draft = await dbGet(
        'SELECT status, id_kasir FROM pesanan_sementara WHERE id_pesanan_sementara = ?',
        [id],
      );
      await dbRun('ROLLBACK');
      if (!draft) return { type: 'not_found' };
      if (draft.status === 'DIPROSES_KASIR' && draft.id_kasir !== cashierId) return { type: 'forbidden' };
      return { type: 'invalid_status' };
    }
    await dbRun('COMMIT');
  } catch (error) {
    await dbRun('ROLLBACK').catch(() => {});
    throw error;
  }
  return { type: 'ok', draft: await findDraftById(id) };
};

const validateDraft = async (id) => {
  const draft = await findDraftById(id);
  if (!draft) return null;
  const detail = draft.detail.map((line) => ({
    ...line,
    subtotal_sekarang: line.qty * line.harga_jual,
    harga_berubah: line.harga_jual !== line.harga_satuan_draft,
    stok_cukup: Boolean(line.is_aktif && line.stok >= line.qty),
  }));
  return {
    id_pesanan_sementara: id,
    status: draft.status,
    detail,
    total_draft: draft.total_draft,
    total_sekarang: detail.reduce((sum, line) => sum + line.subtotal_sekarang, 0),
    harga_berubah: detail.some((line) => line.harga_berubah),
    masalah: detail.filter((line) => !line.stok_cukup).map((line) => ({
      id_produk: line.id_produk,
      nama_produk: line.nama_produk,
      stok_tersedia: line.stok,
      qty_diminta: line.qty,
      aktif: Boolean(line.is_aktif),
    })),
  };
};

const cancelDraft = async (id, reason, actor) => {
  const canCancel = actor.role === 'ADMIN'
    ? "status IN ('DRAFT', 'DIPROSES_KASIR')"
    : actor.role === 'SPG'
      ? "status = 'DRAFT' AND id_pengguna_spg = ?"
      : "status = 'DIPROSES_KASIR' AND id_kasir = ?";
  const params = actor.role === 'ADMIN' ? [reason || null, id] : [reason || null, id, actor.id];
  const result = await dbRun(
    `UPDATE pesanan_sementara
     SET status = 'DIBATALKAN', alasan_batal = ?, diubah_pada = datetime('now')
     WHERE id_pesanan_sementara = ? AND ${canCancel}`,
    params,
  );
  if (!result.changes) {
    const draft = await dbGet('SELECT status FROM pesanan_sementara WHERE id_pesanan_sementara = ?', [id]);
    return draft ? { type: 'invalid_status', status: draft.status } : { type: 'not_found' };
  }
  return { type: 'ok', draft: await findDraftById(id) };
};

const nextSaleNumber = async () => {
  const row = await dbGet(
    `SELECT no_penjualan FROM penjualan WHERE no_penjualan GLOB 'PJ-[0-9]*'
     ORDER BY CAST(SUBSTR(no_penjualan, 4) AS INTEGER) DESC LIMIT 1`,
  );
  const number = row ? Number(row.no_penjualan.slice(3)) + 1 : 1;
  return `PJ-${String(number).padStart(5, '0')}`;
};

const checkoutDraft = async (id, cashierId, { metodeBayar, jumlahBayar, totalDisetujui }) => {
  await dbRun('BEGIN IMMEDIATE');
  try {
    const draft = await dbGet('SELECT * FROM pesanan_sementara WHERE id_pesanan_sementara = ?', [id]);
    if (!draft) { await dbRun('ROLLBACK'); return { type: 'not_found' }; }
    if (draft.status !== 'DIPROSES_KASIR' || draft.id_kasir !== cashierId) {
      await dbRun('ROLLBACK'); return { type: 'invalid_status', status: draft.status };
    }
    const lines = await dbAll(
      `SELECT d.id_produk, d.qty, d.harga_satuan_draft,
              p.harga_jual, p.stok, p.is_aktif
       FROM pesanan_sementara_detail d JOIN produk p ON p.id_produk = d.id_produk
       WHERE d.id_pesanan_sementara = ?`,
      [id],
    );
    if (!lines.length) { await dbRun('ROLLBACK'); return { type: 'empty' }; }
    const issues = lines.filter((line) => !line.is_aktif || line.stok < line.qty);
    if (issues.length) {
      await dbRun('ROLLBACK');
      return { type: 'insufficient_stock', issues: issues.map((line) => ({ id_produk: line.id_produk, stok_tersedia: line.stok, qty_diminta: line.qty, aktif: Boolean(line.is_aktif) })) };
    }
    const total = lines.reduce((sum, line) => sum + line.qty * line.harga_jual, 0);
    if (totalDisetujui !== total) {
      await dbRun('ROLLBACK');
      return { type: 'price_changed', total_sekarang: total };
    }
    if (metodeBayar === 'Tunai' ? jumlahBayar < total : jumlahBayar !== total) {
      await dbRun('ROLLBACK'); return { type: 'invalid_payment', total };
    }
    const saleId = randomUUID();
    const saleNumber = await nextSaleNumber();
    await dbRun(
      `INSERT INTO penjualan
       (id_penjualan, no_penjualan, id_pelanggan, id_kasir, id_pesanan_sementara,
        tanggal_penjualan, metode_bayar, status, total_penjualan, jumlah_bayar)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Selesai', ?, ?)`,
      [saleId, saleNumber, draft.id_pelanggan, cashierId, id, new Date().toISOString(), metodeBayar, total, jumlahBayar],
    );
    for (const line of lines) {
      const before = line.stok;
      const update = await dbRun('UPDATE produk SET stok = stok - ? WHERE id_produk = ? AND stok >= ?', [line.qty, line.id_produk, line.qty]);
      if (update.changes !== 1) throw Object.assign(new Error('STOCK_CHANGED'), { code: 'STOCK_CHANGED' });
      await dbRun(
        `INSERT INTO penjualan_detail (id_detail, id_penjualan, id_produk, qty, harga_satuan, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [randomUUID(), saleId, line.id_produk, line.qty, line.harga_jual, line.qty * line.harga_jual],
      );
      await dbRun(
        `INSERT INTO riwayat_stok
         (id_riwayat, id_produk, id_penjualan, id_pengguna, jenis, qty_perubahan, stok_sebelum, stok_sesudah, keterangan)
         VALUES (?, ?, ?, ?, 'PENJUALAN', ?, ?, ?, ?)`,
        [randomUUID(), line.id_produk, saleId, cashierId, -line.qty, before, before - line.qty, `Checkout draft ${id}`],
      );
    }
    await dbRun("UPDATE pesanan_sementara SET status = 'DIKONVERSI', diubah_pada = datetime('now') WHERE id_pesanan_sementara = ?", [id]);
    await dbRun('COMMIT');
    return { type: 'ok', sale: await dbGet('SELECT * FROM penjualan WHERE id_penjualan = ?', [saleId]), detail: await dbAll('SELECT id_detail, id_penjualan, id_produk, qty, harga_satuan, subtotal FROM penjualan_detail WHERE id_penjualan = ?', [saleId]) };
  } catch (error) {
    await dbRun('ROLLBACK').catch(() => {});
    throw error;
  }
};

module.exports = {
  findDraftById,
  findDrafts,
  ensureDraftEditable,
  deleteDraft,
  createDraft,
  updateDraft,
  addDraftItem,
  updateDraftItem,
  deleteDraftItem,
  sendDraft,
  claimDraft,
  releaseDraft,
  validateDraft,
  cancelDraft,
  checkoutDraft,
};
