const productModel = require('../models/productModel');
const { createNotification } = require('../services/notificationService');

const requiredTextFields = [
  'sku',
  'nama_produk',
  'kategori',
  'warna',
  'ukuran',
];
const editableFields = [...requiredTextFields, 'gambar_url', 'harga_jual', 'stok'];

const sendError = (res, status, code, message, details) =>
  res.status(status).json({
    success: false,
    error: { code, message, ...(details ? { details } : {}) },
  });

const sendDatabaseError = (res, error, operation) => {
  if (
    error.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    error.message?.includes('UNIQUE constraint failed: produk.sku')
  ) {
    return sendError(res, 409, 'DUPLICATE_SKU', 'SKU sudah digunakan.', [
      { field: 'sku', message: 'SKU harus unik.' },
    ]);
  }

  console.error(`[${operation}]`, error);
  return sendError(res, 500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server.');
};

const validateText = (body, fields, { required = false } = {}) => {
  for (const field of fields) {
    if (required && (typeof body[field] !== 'string' || !body[field].trim())) {
      return { field, message: 'Field wajib berupa string nonkosong.' };
    }
    if (
      Object.hasOwn(body, field) &&
      (typeof body[field] !== 'string' || !body[field].trim())
    ) {
      return { field, message: 'Field harus berupa string nonkosong.' };
    }
  }
  return null;
};

const validateNonNegativeInteger = (body, fields, { required = false } = {}) => {
  for (const field of fields) {
    if (
      (required || Object.hasOwn(body, field)) &&
      (!Number.isInteger(body[field]) || body[field] < 0)
    ) {
      return { field, message: 'Field harus berupa integer >= 0.' };
    }
  }
  return null;
};

const validateProductBody = (body, { create = false } = {}) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { field: 'body', message: 'Request body harus berupa object JSON.' };
  }

  const textError = validateText(body, requiredTextFields, { required: create });
  if (textError) return textError;

  const numberError = validateNonNegativeInteger(
    body,
    ['harga_jual', 'stok'],
    { required: create }
  );
  if (numberError) return numberError;

  if (
    Object.hasOwn(body, 'gambar_url') &&
    body.gambar_url !== null &&
    typeof body.gambar_url !== 'string'
  ) {
    return { field: 'gambar_url', message: 'Field harus berupa string atau null.' };
  }

  if (!create && !editableFields.some((field) => Object.hasOwn(body, field))) {
    return { field: 'body', message: 'Tidak ada field produk yang dapat diperbarui.' };
  }
  return null;
};

const getAllProducts = async (req, res) => {
  const { page = '1', limit = '20', q, kategori, warna, ukuran, status, stok } = req.query;
  const parsedPage = Number(page);
  const parsedLimit = Number(limit);
  if (
    typeof page !== 'string' ||
    typeof limit !== 'string' ||
    !Number.isInteger(parsedPage) ||
    parsedPage < 1 ||
    !Number.isInteger(parsedLimit) ||
    parsedLimit < 1 ||
    parsedLimit > 100
  ) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Parameter pagination tidak valid.');
  }
  for (const [field, value] of Object.entries({ q, kategori, warna, ukuran })) {
    if (value !== undefined && typeof value !== 'string') {
      return sendError(res, 400, 'VALIDATION_ERROR', `Filter ${field} tidak valid.`);
    }
  }
  if (status !== undefined && (
    typeof status !== 'string' || !['aktif', 'nonaktif'].includes(status)
  )) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Filter status tidak valid.');
  }
  if (stok !== undefined && (
    typeof stok !== 'string' || !['tersedia', 'habis'].includes(stok)
  )) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Filter stok tidak valid.');
  }

  try {
    const result = await productModel.findAllProducts({
      page: parsedPage,
      limit: parsedLimit,
      filters: { q, kategori, warna, ukuran, status, stok },
    });
    res.json({
      success: true,
      data: result.products,
      meta: {
        page: parsedPage,
        limit: parsedLimit,
        total: result.total,
        total_pages: Math.ceil(result.total / parsedLimit),
      },
    });
  } catch (error) {
    sendDatabaseError(res, error, 'getAllProducts');
  }
};

const getProductById = async (req, res) => {
  try {
    const product = await productModel.findProductById(req.params.id);
    if (!product) {
      return sendError(res, 404, 'NOT_FOUND', 'Produk tidak ditemukan.');
    }
    res.json({ success: true, data: product });
  } catch (error) {
    sendDatabaseError(res, error, 'getProductById');
  }
};

const createProduct = async (req, res) => {
  const validationError = validateProductBody(req.body, { create: true });
  if (validationError) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Data produk tidak valid.', [
      validationError,
    ]);
  }

  try {
    const product = await productModel.createProduct(req.body);
    await createNotification({ category: 'products', type: 'product_created', title: 'Produk baru ditambahkan', message: `Produk ${product.nama_produk} berhasil ditambahkan.`, actorId: req.authUser.id_pengguna, entityType: 'product', entityId: product.id_produk });
    res.status(201).json({ success: true, data: product });
  } catch (error) {
    sendDatabaseError(res, error, 'createProduct');
  }
};

const updateProduct = async (req, res) => {
  if (Object.hasOwn(req.body ?? {}, 'stok')) {
    return sendError(res, 400, 'STOCK_ADJUSTMENT_REQUIRED', 'Perubahan stok harus dilakukan dari detail produk agar tercatat dalam riwayat stok.');
  }
  const validationError = validateProductBody(req.body);
  if (validationError) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Data produk tidak valid.', [
      validationError,
    ]);
  }

  try {
    const product = await productModel.updateProduct(req.params.id, req.body);
    if (!product) {
      return sendError(res, 404, 'NOT_FOUND', 'Produk tidak ditemukan.');
    }
    await createNotification({ category: 'products', type: 'product_updated', title: 'Data produk diperbarui', message: `Informasi produk ${product.nama_produk} telah diperbarui.`, actorId: req.authUser.id_pengguna, entityType: 'product', entityId: product.id_produk });
    res.json({ success: true, data: product });
  } catch (error) {
    sendDatabaseError(res, error, 'updateProduct');
  }
};

const updateProductStatus = async (req, res) => {
  if (typeof req.body?.is_aktif !== 'boolean') {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Status produk tidak valid.', [
      { field: 'is_aktif', message: 'Field harus berupa boolean.' },
    ]);
  }

  try {
    const product = await productModel.updateProductStatus(
      req.params.id,
      req.body.is_aktif
    );
    if (!product) {
      return sendError(res, 404, 'NOT_FOUND', 'Produk tidak ditemukan.');
    }
    await createNotification({ category: 'products', type: 'product_status_changed', title: 'Status produk berubah', message: `Status produk ${product.nama_produk} diperbarui.`, actorId: req.authUser.id_pengguna, entityType: 'product', entityId: product.id_produk });
    res.json({ success: true, data: product });
  } catch (error) {
    sendDatabaseError(res, error, 'updateProductStatus');
  }
};

const deleteProduct = async (req, res) => {
  try {
    const product = await productModel.findProductById(req.params.id);
    if (!product) {
      return sendError(res, 404, 'NOT_FOUND', 'Produk tidak ditemukan.');
    }

    await productModel.deleteProduct(req.params.id);
    res.json({
      success: true,
      message: 'Produk berhasil dihapus.',
      data: { id_produk: req.params.id },
    });
  } catch (error) {
    if (
      error.code === 'SQLITE_CONSTRAINT_FOREIGNKEY' ||
      error.message?.includes('FOREIGN KEY constraint failed')
    ) {
      return sendError(
        res,
        409,
        'PRODUCT_IN_USE',
        'Produk tidak dapat dihapus karena sudah digunakan dalam transaksi penjualan.',
      );
    }

    return sendDatabaseError(res, error, 'deleteProduct');
  }
};

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  updateProductStatus,
  deleteProduct,
};
