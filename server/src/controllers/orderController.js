const orderModel = require('../models/orderModel');
const { createNotification } = require('../services/notificationService');

const sendError = (res, status, code, message, details) => res.status(status).json({
  success: false,
  error: { code, message, ...(details ? { details } : {}) },
});

const databaseError = (res, error, operation) => {
  if (error.code === 'PRODUCT_NOT_FOUND') return sendError(res, 404, 'PRODUCT_NOT_FOUND', 'Satu atau lebih produk tidak ditemukan.');
  if (error.code === 'PRODUCT_INACTIVE') return sendError(res, 409, 'PRODUCT_INACTIVE', 'Produk nonaktif tidak bisa dimasukkan ke draft.');
  if (error.code === 'SQLITE_CONSTRAINT_FOREIGNKEY' || /FOREIGN KEY constraint failed/i.test(error.message ?? '')) {
    return sendError(res, 404, 'REFERENCE_NOT_FOUND', 'Pelanggan atau data yang dipilih tidak ditemukan.');
  }
  if (error.code === 'SQLITE_CONSTRAINT_UNIQUE' || /UNIQUE constraint failed/i.test(error.message ?? '')) {
    return sendError(res, 409, 'DUPLICATE_ITEM', 'Produk yang sama sudah ada di draft.');
  }
  if (error.code === 'STOCK_CHANGED') return sendError(res, 409, 'INSUFFICIENT_STOCK', 'Stok berubah saat checkout. Muat ulang validasi sebelum mencoba lagi.');
  console.error(`[${operation}]`, error);
  return sendError(res, 500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server.');
};

const actor = (req) => ({ id: req.authUser.id_pengguna, role: req.user.role });
const validateItems = (items) => {
  if (!Array.isArray(items)) return 'items harus berupa array.';
  const seen = new Set();
  for (const [index, item] of items.entries()) {
    if (!item || typeof item !== 'object' || typeof item.id_produk !== 'string' || !item.id_produk.trim()) return `items[${index}].id_produk tidak valid.`;
    if (!Number.isInteger(item.qty) || item.qty < 1) return `items[${index}].qty harus integer lebih dari 0.`;
    if (seen.has(item.id_produk)) return 'Produk yang sama tidak boleh berulang di items.';
    seen.add(item.id_produk);
  }
  return null;
};

const getAll = async (req, res) => {
  const status = req.query.status;
  const statuses = ['DRAFT', 'MENUNGGU_KASIR', 'DIPROSES_KASIR', 'DIKONVERSI', 'DIBATALKAN'];
  if (status && !statuses.includes(status)) return sendError(res, 400, 'VALIDATION_ERROR', 'Status draft tidak valid.');
  if (req.user.role === 'KASIR' && status && !['MENUNGGU_KASIR', 'DIPROSES_KASIR'].includes(status)) return sendError(res, 403, 'FORBIDDEN', 'Kasir hanya dapat melihat draft dalam antrean atau yang sedang diproses.');
  try {
    const data = await orderModel.findDrafts({ role: req.user.role, userId: req.authUser.id_pengguna, status });
    return res.json({ success: true, data });
  } catch (error) { return databaseError(res, error, 'getDrafts'); }
};

const getById = async (req, res) => {
  try {
    const data = await orderModel.findDraftById(req.params.id);
    if (!data) return sendError(res, 404, 'NOT_FOUND', 'Draft tidak ditemukan.');
    if (req.user.role === 'SPG' && data.id_pengguna_spg !== req.authUser.id_pengguna) return sendError(res, 403, 'FORBIDDEN', 'Draft ini milik SPG lain.');
    if (req.user.role === 'KASIR' && data.status === 'DIPROSES_KASIR' && data.id_kasir !== req.authUser.id_pengguna) return sendError(res, 403, 'FORBIDDEN', 'Draft sedang diproses kasir lain.');
    return res.json({ success: true, data });
  } catch (error) { return databaseError(res, error, 'getDraft'); }
};

const create = async (req, res) => {
  const body = req.body ?? {};
  if (typeof body !== 'object' || Array.isArray(body)) return sendError(res, 400, 'VALIDATION_ERROR', 'Request body harus berupa object JSON.');
  if (typeof body.id_pelanggan !== 'string' || !body.id_pelanggan.trim()) return sendError(res, 400, 'CUSTOMER_REQUIRED', 'Pilih pelanggan sebelum membuat draft.');
  if (body.catatan != null && typeof body.catatan !== 'string') return sendError(res, 400, 'VALIDATION_ERROR', 'catatan harus berupa string.');
  const items = body.items ?? [];
  const invalid = validateItems(items);
  if (invalid) return sendError(res, 400, 'VALIDATION_ERROR', invalid);
  try {
    const data = await orderModel.createDraft({ idPelanggan: body.id_pelanggan, catatan: body.catatan, items, userId: req.authUser.id_pengguna });
    return res.status(201).json({ success: true, data });
  } catch (error) { return databaseError(res, error, 'createDraft'); }
};

const checkEditable = async (req, res) => {
  const result = await orderModel.ensureDraftEditable(req.params.id, actor(req));
  if (result.type === 'not_found') { sendError(res, 404, 'NOT_FOUND', 'Draft tidak ditemukan.'); return false; }
  if (result.type === 'forbidden') { sendError(res, 403, 'FORBIDDEN', 'Draft ini bukan milik akun Anda.'); return false; }
  if (result.type === 'invalid_status') { sendError(res, 409, 'INVALID_STATUS', `Draft berstatus ${result.status} tidak dapat diubah.`); return false; }
  return true;
};

const update = async (req, res) => {
  const body = req.body ?? {};
  if (!Object.hasOwn(body, 'id_pelanggan') && !Object.hasOwn(body, 'catatan')) return sendError(res, 400, 'VALIDATION_ERROR', 'Kirim id_pelanggan dan/atau catatan.');
  if (Object.hasOwn(body, 'id_pelanggan') && (typeof body.id_pelanggan !== 'string' || !body.id_pelanggan.trim())) return sendError(res, 400, 'CUSTOMER_REQUIRED', 'Draft harus memiliki pelanggan.');
  if (Object.hasOwn(body, 'catatan') && body.catatan !== null && typeof body.catatan !== 'string') return sendError(res, 400, 'VALIDATION_ERROR', 'catatan harus berupa string atau null.');
  if (!await checkEditable(req, res)) return;
  try {
    const updated = await orderModel.updateDraft(req.params.id, body, actor(req));
    if (!updated.changes) return sendError(res, 409, 'INVALID_STATUS', 'Draft tidak lagi dapat diubah.');
    return res.json({ success: true, data: await orderModel.findDraftById(req.params.id) });
  } catch (error) { return databaseError(res, error, 'updateDraft'); }
};

const addItem = async (req, res) => {
  const invalid = validateItems([req.body]);
  if (invalid) return sendError(res, 400, 'VALIDATION_ERROR', invalid);
  if (!await checkEditable(req, res)) return;
  try {
    const result = await orderModel.addDraftItem(req.params.id, req.body, actor(req));
    if (result.type === 'product_not_found') return sendError(res, 404, 'PRODUCT_NOT_FOUND', 'Produk tidak ditemukan.');
    if (result.type === 'product_inactive') return sendError(res, 409, 'PRODUCT_INACTIVE', 'Produk nonaktif tidak bisa dimasukkan ke draft.');
    if (result.type === 'not_editable') return sendError(res, 409, 'INVALID_STATUS', 'Draft tidak lagi dapat diubah.');
    return res.json({ success: true, data: result.draft });
  } catch (error) { return databaseError(res, error, 'addDraftItem'); }
};

const updateItem = async (req, res) => {
  const qty = req.body?.qty;
  if (!Number.isInteger(qty) || qty < 1) return sendError(res, 400, 'VALIDATION_ERROR', 'qty harus integer lebih dari 0.');
  if (!await checkEditable(req, res)) return;
  try {
    const data = await orderModel.updateDraftItem(req.params.id, req.params.detailId, qty, actor(req));
    return data ? res.json({ success: true, data }) : sendError(res, 404, 'NOT_FOUND', 'Item draft tidak ditemukan.');
  } catch (error) { return databaseError(res, error, 'updateDraftItem'); }
};

const deleteItem = async (req, res) => {
  if (!await checkEditable(req, res)) return;
  try {
    const data = await orderModel.deleteDraftItem(req.params.id, req.params.detailId, actor(req));
    return data ? res.json({ success: true, data }) : sendError(res, 404, 'NOT_FOUND', 'Item draft tidak ditemukan.');
  } catch (error) { return databaseError(res, error, 'deleteDraftItem'); }
};

const send = async (req, res) => {
  if (!await checkEditable(req, res)) return;
  try {
    const result = await orderModel.sendDraft(req.params.id);
    if (result.type === 'missing_customer') return sendError(res, 400, 'CUSTOMER_REQUIRED', 'Pilih pelanggan sebelum mengirim draft ke kasir.');
    if (result.type === 'empty') return sendError(res, 400, 'EMPTY_DRAFT', 'Tambahkan minimal satu produk sebelum mengirim ke kasir.');
    if (result.type === 'invalid_status') return sendError(res, 409, 'INVALID_STATUS', `Draft berstatus ${result.status} tidak dapat dikirim.`);
    await createNotification({ category: 'orders', type: 'order_sent', title: 'Pesanan baru menunggu Kasir', message: `Pesanan ${req.params.id} dikirim SPG ke antrean Kasir.`, actorId: req.authUser.id_pengguna, entityType: 'order', entityId: req.params.id });
    return res.json({ success: true, data: result.draft });
  } catch (error) { return databaseError(res, error, 'sendDraft'); }
};

const claim = async (req, res) => {
  try {
    const result = await orderModel.claimDraft(req.params.id, req.authUser.id_pengguna);
    if (result.type === 'not_found') return sendError(res, 404, 'NOT_FOUND', 'Draft tidak ditemukan.');
    if (result.type === 'invalid_status') return sendError(res, 409, 'ALREADY_CLAIMED', `Draft berstatus ${result.status} dan tidak tersedia untuk diklaim.`);
    await createNotification({ category: 'orders', type: 'order_claimed', title: 'Pesanan diambil Kasir', message: `Pesanan ${req.params.id} mulai diproses oleh Kasir.`, actorId: req.authUser.id_pengguna, entityType: 'order', entityId: req.params.id });
    return res.json({ success: true, data: result.draft });
  } catch (error) { return databaseError(res, error, 'claimDraft'); }
};

const release = async (req, res) => {
  try {
    const result = await orderModel.releaseDraft(req.params.id, req.authUser.id_pengguna);
    if (result.type === 'not_found') return sendError(res, 404, 'NOT_FOUND', 'Draft tidak ditemukan.');
    if (result.type === 'forbidden') return sendError(res, 403, 'FORBIDDEN', 'Draft sedang diproses oleh kasir lain.');
    if (result.type === 'invalid_status') return sendError(res, 409, 'INVALID_STATUS', 'Draft tidak sedang diproses dan tidak dapat dikembalikan ke antrean.');
    await createNotification({ category: 'orders', type: 'order_released', title: 'Pesanan dikembalikan ke antrean', message: `Pesanan ${req.params.id} dikembalikan ke antrean Kasir.`, actorId: req.authUser.id_pengguna, entityType: 'order', entityId: req.params.id });
    return res.json({ success: true, data: result.draft });
  } catch (error) { return databaseError(res, error, 'releaseDraft'); }
};

const validate = async (req, res) => {
  try {
    const draft = await orderModel.findDraftById(req.params.id);
    if (!draft) return sendError(res, 404, 'NOT_FOUND', 'Draft tidak ditemukan.');
    if (req.user.role === 'KASIR' && (draft.status !== 'DIPROSES_KASIR' || draft.id_kasir !== req.authUser.id_pengguna)) return sendError(res, 409, 'CLAIM_REQUIRED', 'Kasir harus mengklaim draft sebelum melakukan validasi.');
    const data = await orderModel.validateDraft(req.params.id);
    return res.json({ success: true, data });
  } catch (error) { return databaseError(res, error, 'validateDraft'); }
};

const cancel = async (req, res) => {
  const reason = req.body?.alasan_batal;
  if (reason != null && typeof reason !== 'string') return sendError(res, 400, 'VALIDATION_ERROR', 'alasan_batal harus berupa string.');
  let current;
  try {
    current = await orderModel.findDraftById(req.params.id);
    if (!current) return sendError(res, 404, 'NOT_FOUND', 'Draft tidak ditemukan.');
    if (req.user.role === 'SPG' && (current.id_pengguna_spg !== req.authUser.id_pengguna || current.status !== 'DRAFT')) return sendError(res, 403, 'FORBIDDEN', 'SPG hanya dapat membatalkan draft miliknya yang belum dikirim.');
    if (req.user.role === 'KASIR' && (current.id_kasir !== req.authUser.id_pengguna || current.status !== 'DIPROSES_KASIR')) return sendError(res, 403, 'FORBIDDEN', 'Kasir hanya dapat membatalkan draft yang sedang diproses olehnya.');
    const result = await orderModel.cancelDraft(req.params.id, reason, actor(req));
    if (result.type === 'invalid_status') return sendError(res, 409, 'INVALID_STATUS', `Draft berstatus ${result.status} tidak dapat dibatalkan.`);
    return res.json({ success: true, data: result.draft });
  } catch (error) { return databaseError(res, error, 'cancelDraft'); }
};

const remove = async (req, res) => {
  try {
    const draft = await orderModel.findDraftById(req.params.id);
    if (!draft) return sendError(res, 404, 'NOT_FOUND', 'Draft tidak ditemukan.');
    if (req.user.role === 'SPG' && draft.id_pengguna_spg !== req.authUser.id_pengguna) return sendError(res, 403, 'FORBIDDEN', 'Draft ini bukan milik akun Anda.');
    const deletableStatuses = req.user.role === 'SPG'
      ? ['DRAFT', 'MENUNGGU_KASIR', 'DIPROSES_KASIR', 'DIBATALKAN']
      : ['DRAFT', 'DIBATALKAN'];
    if (!deletableStatuses.includes(draft.status)) return sendError(res, 409, 'INVALID_STATUS', 'Draft yang sudah menjadi penjualan tidak dapat dihapus.');
    const deleted = await orderModel.deleteDraft(req.params.id, actor(req));
    if (!deleted) return sendError(res, 409, 'INVALID_STATUS', 'Status draft berubah. Muat ulang daftar sebelum menghapus.');
    return res.json({ success: true, data: { id_pesanan_sementara: req.params.id } });
  } catch (error) { return databaseError(res, error, 'deleteDraft'); }
};

const checkout = async (req, res) => {
  const { metode_bayar: metodeBayar, jumlah_bayar: jumlahBayar, total_disetujui: totalDisetujui } = req.body ?? {};
  if (!['Tunai', 'QRIS', 'Debit'].includes(metodeBayar)) return sendError(res, 400, 'VALIDATION_ERROR', 'metode_bayar harus Tunai, QRIS, atau Debit.');
  if (!Number.isSafeInteger(jumlahBayar) || jumlahBayar < 0 || !Number.isSafeInteger(totalDisetujui) || totalDisetujui < 0) return sendError(res, 400, 'VALIDATION_ERROR', 'jumlah_bayar dan total_disetujui harus berupa integer >= 0.');
  try {
    const result = await orderModel.checkoutDraft(req.params.id, req.authUser.id_pengguna, { metodeBayar, jumlahBayar, totalDisetujui });
    if (result.type === 'not_found') return sendError(res, 404, 'NOT_FOUND', 'Draft tidak ditemukan.');
    if (result.type === 'invalid_status') return sendError(res, 409, 'INVALID_STATUS', 'Klaim draft ini atau statusnya sudah berubah.');
    if (result.type === 'empty') return sendError(res, 400, 'EMPTY_DRAFT', 'Draft tidak memiliki produk.');
    if (result.type === 'insufficient_stock') return sendError(res, 409, 'INSUFFICIENT_STOCK', 'Stok terbaru tidak cukup untuk checkout.', result.issues);
    if (result.type === 'price_changed') return sendError(res, 409, 'PRICE_CHANGED', 'Harga berubah. Periksa total terbaru dan minta persetujuan pelanggan.', [{ total_sekarang: result.total_sekarang }]);
    if (result.type === 'invalid_payment') return sendError(res, 400, 'PAYMENT_INVALID', 'Pembayaran non-tunai harus sama dengan total; pembayaran tunai minimal sebesar total.');
    await createNotification({ category: 'sales', type: 'sale_completed', title: 'Transaksi baru berhasil', message: `Pesanan ${req.params.id} berhasil diselesaikan menjadi transaksi.`, actorId: req.authUser.id_pengguna, entityType: 'sale', entityId: result.sale?.id_penjualan ?? req.params.id });
    return res.status(201).json({ success: true, data: result.sale, detail: result.detail });
  } catch (error) { return databaseError(res, error, 'checkoutDraft'); }
};

module.exports = { getAll, getById, create, update, addItem, updateItem, deleteItem, send, claim, release, validate, cancel, remove, checkout };
