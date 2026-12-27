const salesModel = require('../models/salesModel');
const { createNotification } = require('../services/notificationService');

const ALLOWED_PAYMENT_METHODS = ['Tunai', 'QRIS', 'Debit', 'Kredit'];
const ALLOWED_STATUSES = ['Tertunda', 'Selesai', 'Dibatalkan'];

const sendError = (res, status, code, message, details) =>
  res.status(status).json({
    success: false,
    error: { code, message, ...(details ? { details } : {}) },
  });

const sendDatabaseError = (res, error, operation) => {
  if (error.code === 'SQLITE_CONSTRAINT_UNIQUE' || error.message?.includes('UNIQUE constraint failed')) {
    return sendError(res, 409, 'DUPLICATE_TRANSACTION_NUMBER', 'Nomor transaksi sudah digunakan.');
  }

  if (error.code === 'SQLITE_CONSTRAINT_FOREIGNKEY' || error.message?.includes('FOREIGN KEY constraint failed')) {
    return sendError(res, 409, 'REFERENCE_CONSTRAINT', 'Data yang direferensikan tidak dapat diproses.');
  }

  console.error(`[${operation}]`, error);
  return sendError(res, 500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server.');
};

const isValidIsoDate = (value) => {
  if (typeof value !== 'string' || !value.trim()) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && value.includes('T');
};

const validateCreateBody = (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { field: 'body', message: 'Request body harus berupa object JSON.' };
  }

  if (typeof body.id_pelanggan !== 'string' || !body.id_pelanggan.trim()) {
    return { field: 'id_pelanggan', message: 'Pelanggan wajib dipilih.' };
  }

  if (!isValidIsoDate(body.tanggal_penjualan)) {
    return { field: 'tanggal_penjualan', message: 'Tanggal penjualan harus berupa ISO 8601 yang valid.' };
  }

  if (!ALLOWED_PAYMENT_METHODS.includes(body.metode_bayar)) {
    return { field: 'metode_bayar', message: 'Metode pembayaran tidak valid.' };
  }

  if (!['Tertunda', 'Selesai'].includes(body.status)) {
    return { field: 'status', message: 'Status transaksi saat dibuat hanya Tertunda atau Selesai.' };
  }

  if (!Number.isInteger(body.jumlah_bayar) || body.jumlah_bayar < 0) {
    return { field: 'jumlah_bayar', message: 'Jumlah bayar harus berupa integer >= 0.' };
  }

  if (!Array.isArray(body.detail) || body.detail.length === 0) {
    return { field: 'detail', message: 'Detail transaksi minimal berisi satu barang.' };
  }

  const seenProducts = new Set();
  for (let index = 0; index < body.detail.length; index += 1) {
    const line = body.detail[index];
    if (!line || typeof line !== 'object' || Array.isArray(line)) {
      return { field: `detail[${index}]`, message: 'Detail barang harus berupa object.' };
    }
    if (typeof line.id_produk !== 'string' || !line.id_produk.trim()) {
      return { field: `detail[${index}].id_produk`, message: 'Produk wajib dipilih.' };
    }
    if (!Number.isInteger(line.qty) || line.qty <= 0) {
      return { field: `detail[${index}].qty`, message: 'Qty harus berupa integer > 0.' };
    }
    if (seenProducts.has(line.id_produk)) {
      return { field: `detail[${index}].id_produk`, message: 'Produk yang sama tidak boleh muncul dua kali dalam satu transaksi.' };
    }
    seenProducts.add(line.id_produk);
  }

  if (body.status === 'Tertunda' && body.metode_bayar !== 'Tunai') {
    return { field: 'metode_bayar', message: 'Transaksi tertunda hanya dapat menggunakan metode Tunai.' };
  }

  return null;
};

const getAllSales = async (_req, res) => {
  try {
    const sales = await salesModel.findAllSales();
    res.json({ success: true, data: sales });
  } catch (error) {
    sendDatabaseError(res, error, 'getAllSales');
  }
};

const getSaleById = async (req, res) => {
  try {
    const sale = await salesModel.findSaleById(req.params.id);
    if (!sale) {
      return sendError(res, 404, 'NOT_FOUND', 'Transaksi tidak ditemukan.');
    }
    res.json({ success: true, data: sale });
  } catch (error) {
    sendDatabaseError(res, error, 'getSaleById');
  }
};

const directCheckout = async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Request body harus berupa object JSON.');
  }
  if (typeof body.id_pelanggan !== 'string' || !body.id_pelanggan.trim()) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Pelanggan wajib dipilih.');
  }
  if (!['Tunai', 'QRIS', 'Debit'].includes(body.metode_bayar)) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Metode pembayaran harus Tunai, QRIS, atau Debit.');
  }
  if (!Number.isSafeInteger(body.jumlah_bayar) || body.jumlah_bayar < 0
    || !Number.isSafeInteger(body.total_disetujui) || body.total_disetujui < 0) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Jumlah bayar dan total disetujui harus berupa integer >= 0.');
  }
  if (!Array.isArray(body.detail) || body.detail.length === 0) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Pesanan harus memiliki minimal satu produk.');
  }

  const seenProducts = new Set();
  for (const [index, line] of body.detail.entries()) {
    if (!line || typeof line !== 'object' || Array.isArray(line)
      || typeof line.id_produk !== 'string' || !line.id_produk.trim()
      || !Number.isSafeInteger(line.qty) || line.qty < 1) {
      return sendError(res, 400, 'VALIDATION_ERROR', `Detail produk ke-${index + 1} tidak valid.`);
    }
    if (seenProducts.has(line.id_produk)) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Produk yang sama tidak boleh muncul dua kali.');
    }
    seenProducts.add(line.id_produk);
  }

  try {
    const result = await salesModel.createCashierSale({
      cashierId: req.authUser.id_pengguna,
      customerId: body.id_pelanggan,
      method: body.metode_bayar,
      paid: body.jumlah_bayar,
      expectedTotal: body.total_disetujui,
      lines: body.detail,
    });
    if (result.type === 'customer_not_found') return sendError(res, 404, 'CUSTOMER_NOT_FOUND', 'Pelanggan tidak ditemukan.');
    if (result.type === 'products_not_found') return sendError(res, 404, 'PRODUCT_NOT_FOUND', 'Satu atau lebih produk tidak ditemukan.', result.products.map((id_produk) => ({ id_produk })));
    if (result.type === 'products_inactive') return sendError(res, 409, 'PRODUCT_INACTIVE', 'Produk nonaktif tidak dapat dijual.', result.products.map((id_produk) => ({ id_produk })));
    if (result.type === 'insufficient_stock') return sendError(res, 409, 'INSUFFICIENT_STOCK', 'Stok produk tidak mencukupi.', result.issues);
    if (result.type === 'price_changed') return sendError(res, 409, 'PRICE_CHANGED', 'Harga produk berubah. Periksa dan setujui total terbaru sebelum membayar.', [{ total_sekarang: result.total }]);
    if (result.type === 'invalid_payment') return sendError(res, 400, 'PAYMENT_INVALID', 'Pembayaran tunai minimal sebesar total; QRIS dan Debit harus sama dengan total.');
    if (result.type === 'total_overflow') return sendError(res, 400, 'VALIDATION_ERROR', 'Total pesanan melebihi batas nilai yang dapat diproses.');
    await createNotification({ category: 'sales', type: 'sale_completed', title: 'Transaksi baru berhasil', message: `Transaksi ${result.sale?.no_penjualan ?? result.sale?.id_penjualan ?? 'baru'} berhasil dibuat dari Desktop Kasir.`, actorId: req.authUser.id_pengguna, entityType: 'sale', entityId: result.sale?.id_penjualan ?? null });
    return res.status(201).json({ success: true, data: result.sale });
  } catch (error) {
    if (error.code === 'STOCK_CHANGED') {
      return sendError(res, 409, 'INSUFFICIENT_STOCK', 'Stok berubah saat checkout. Muat ulang katalog sebelum mencoba lagi.');
    }
    return sendDatabaseError(res, error, 'directCheckout');
  }
};

const createSale = async (req, res) => {
  const validationError = validateCreateBody(req.body);
  if (validationError) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Data transaksi tidak valid.', [validationError]);
  }

  try {
    const customer = await salesModel.findCustomerById(req.body.id_pelanggan);
    if (!customer) {
      return sendError(res, 404, 'CUSTOMER_NOT_FOUND', 'Pelanggan tidak ditemukan.');
    }

    const productIds = req.body.detail.map((line) => line.id_produk);
    const products = await salesModel.findProductsByIds(productIds);
    if (products.length !== productIds.length) {
      const existingIds = new Set(products.map((product) => product.id_produk));
      const missing = productIds.filter((id) => !existingIds.has(id));
      return sendError(res, 404, 'PRODUCT_NOT_FOUND', 'Satu atau lebih produk tidak ditemukan.', [
        ...missing.map((id_produk) => ({ id_produk })),
      ]);
    }

    const productsById = new Map(products.map((product) => [product.id_produk, product]));
    const inactive = products.filter((product) => !product.is_aktif);
    if (inactive.length) {
      return sendError(res, 409, 'PRODUCT_INACTIVE', 'Produk nonaktif tidak dapat dijual.',
        inactive.map((product) => ({ id_produk: product.id_produk, sku: product.sku })));
    }

    const insufficientStock = req.body.detail
      .filter((line) => productsById.get(line.id_produk).stok < line.qty)
      .map((line) => ({
        id_produk: line.id_produk,
        stok_tersedia: productsById.get(line.id_produk).stok,
        qty_diminta: line.qty,
      }));
    if (insufficientStock.length) {
      return sendError(res, 409, 'INSUFFICIENT_STOCK', 'Stok produk tidak mencukupi.', insufficientStock);
    }

    const total = req.body.detail.reduce(
      (sum, line) => sum + line.qty * productsById.get(line.id_produk).harga_jual,
      0
    );

    if (req.body.status === 'Selesai' && req.body.jumlah_bayar < total) {
      return sendError(res, 400, 'PAYMENT_INSUFFICIENT', 'Jumlah bayar untuk transaksi selesai tidak boleh kurang dari total.', [
        { field: 'jumlah_bayar', minimum: total },
      ]);
    }

    if (req.body.status === 'Tertunda' && req.body.jumlah_bayar > total) {
      return sendError(res, 400, 'PAYMENT_EXCEEDS_TOTAL', 'Jumlah bayar transaksi tertunda tidak boleh melebihi total.', [
        { field: 'jumlah_bayar', maximum: total },
      ]);
    }

    const latestNumber = await salesModel.findLatestSaleNumber();
    const latestSequence = latestNumber ? Number(latestNumber.slice(3)) : 0;
    const noPenjualan = `PJ-${String(Number.isFinite(latestSequence) ? latestSequence + 1 : 1).padStart(5, '0')}`;

    const sale = await salesModel.createSale({
      noPenjualan,
      idPelanggan: customer.id_pelanggan,
      tanggalPenjualan: new Date(req.body.tanggal_penjualan).toISOString(),
      metodeBayar: req.body.metode_bayar,
      status: req.body.status,
      jumlahBayar: req.body.jumlah_bayar,
      lines: req.body.detail,
      productsById,
    });

    res.status(201).json({ success: true, data: sale });
  } catch (error) {
    if (error.code === 'STOCK_CHANGED') {
      return sendError(res, 409, 'INSUFFICIENT_STOCK', 'Stok berubah saat transaksi diproses. Silakan coba lagi.');
    }
    sendDatabaseError(res, error, 'createSale');
  }
};

const updateSaleStatus = async (req, res) => {
  const nextStatus = req.body?.status;
  if (nextStatus !== 'Dibatalkan') {
    return sendError(res, 409, 'DESKTOP_CHECKOUT_REQUIRED', 'Transaksi resmi hanya dapat dibuat dan diselesaikan melalui checkout Desktop Kasir.');
  }
  if (!ALLOWED_STATUSES.includes(nextStatus)) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Status transaksi tidak valid.', [
      { field: 'status', message: `Status harus salah satu dari: ${ALLOWED_STATUSES.join(', ')}.` },
    ]);
  }

  let additionalPayment = 0;
  if (nextStatus === 'Selesai') {
    additionalPayment = req.body?.jumlah_bayar_tambahan;
    if (!Number.isInteger(additionalPayment) || additionalPayment < 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Pembayaran tambahan tidak valid.', [
        {
          field: 'jumlah_bayar_tambahan',
          message: 'Pembayaran tambahan wajib berupa integer >= 0.',
        },
      ]);
    }
  } else if (Object.hasOwn(req.body ?? {}, 'jumlah_bayar_tambahan')) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Pembayaran tambahan hanya dikirim saat menyelesaikan transaksi.', [
      { field: 'jumlah_bayar_tambahan', message: 'Field ini hanya berlaku untuk status Selesai.' },
    ]);
  }

  try {
    const result = await salesModel.updateSaleStatus(
      req.params.id,
      nextStatus,
      additionalPayment,
      req.authUser.id_pengguna
    );

    if (result.type === 'not_found') {
      return sendError(res, 404, 'NOT_FOUND', 'Transaksi tidak ditemukan.');
    }
    if (result.type === 'invalid_transition') {
      return sendError(res, 409, 'INVALID_STATUS_TRANSITION', `Status ${result.from} tidak dapat diubah menjadi ${result.to}.`);
    }
    if (result.type === 'payment_insufficient') {
      return sendError(
        res,
        400,
        'PAYMENT_INSUFFICIENT',
        'Pembayaran tambahan belum mencukupi sisa tagihan transaksi.',
        [{
          field: 'jumlah_bayar_tambahan',
          minimum: result.amountDue,
          amount_due: result.amountDue,
        }]
      );
    }
    if (result.type === 'invalid_payment_method') {
      return sendError(
        res,
        409,
        'INVALID_PAYMENT_METHOD',
        'Transaksi tertunda hanya dapat diselesaikan dengan metode pembayaran Tunai.'
      );
    }

    await createNotification({ category: 'sales', type: 'sale_status_changed', title: 'Status transaksi berubah', message: `Status transaksi ${result.sale?.no_penjualan ?? req.params.id} diperbarui menjadi ${nextStatus}.`, actorId: req.authUser.id_pengguna, entityType: 'sale', entityId: req.params.id });
    return res.json({ success: true, data: result.sale });
  } catch (error) {
    if (error.code === 'PRODUCT_NOT_FOUND_FOR_RESTORE') {
      return sendError(res, 409, 'PRODUCT_RESTORE_FAILED', 'Stok tidak dapat dikembalikan karena produk tidak ditemukan.');
    }
    return sendDatabaseError(res, error, 'updateSaleStatus');
  }
};

module.exports = {
  getAllSales,
  getSaleById,
  directCheckout,
  createSale,
  updateSaleStatus,
};
