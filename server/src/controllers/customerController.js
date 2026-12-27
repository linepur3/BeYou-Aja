const customerModel = require('../models/customerModel');
const { createNotification } = require('../services/notificationService');

const editableFields = ['nama_pelanggan', 'no_telepon', 'alamat'];

const sendError = (res, status, code, message, details) =>
  res.status(status).json({
    success: false,
    error: { code, message, ...(details ? { details } : {}) },
  });

const sendDatabaseError = (res, error, operation) => {
  console.error(`[${operation}]`, error);
  return sendError(res, 500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server.');
};

const validateCustomerBody = (body, { create = false } = {}) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { field: 'body', message: 'Request body harus berupa object JSON.' };
  }

  if (create && (typeof body.nama_pelanggan !== 'string' || !body.nama_pelanggan.trim())) {
    return { field: 'nama_pelanggan', message: 'Field wajib berupa string nonkosong.' };
  }

  if (
    Object.hasOwn(body, 'nama_pelanggan') &&
    (typeof body.nama_pelanggan !== 'string' || !body.nama_pelanggan.trim())
  ) {
    return { field: 'nama_pelanggan', message: 'Field harus berupa string nonkosong.' };
  }

  for (const field of ['no_telepon', 'alamat']) {
    if (
      Object.hasOwn(body, field) &&
      body[field] !== null &&
      typeof body[field] !== 'string'
    ) {
      return { field, message: 'Field harus berupa string atau null.' };
    }
  }

  // Nomor telepon disimpan sebagai TEXT, tetapi format input dibatasi ke digit.
  if (
    Object.hasOwn(body, 'no_telepon') &&
    body.no_telepon !== null &&
    body.no_telepon !== '' &&
    !/^\d+$/.test(body.no_telepon)
  ) {
    return {
      field: 'no_telepon',
      message: 'Nomor telepon hanya boleh berisi angka.',
    };
  }

  if (!create && !editableFields.some((field) => Object.hasOwn(body, field))) {
    return { field: 'body', message: 'Tidak ada field pelanggan yang dapat diperbarui.' };
  }

  return null;
};

const validatePagination = (req) => {
  const { page = '1', limit = '20', q } = req.query;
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
    return { error: { field: 'pagination', message: 'Parameter pagination tidak valid.' } };
  }

  if (q !== undefined && typeof q !== 'string') {
    return { error: { field: 'q', message: 'Parameter pencarian tidak valid.' } };
  }

  return { page: parsedPage, limit: parsedLimit, q };
};

const getAllCustomers = async (req, res) => {
  const pagination = validatePagination(req);
  if (pagination.error) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Parameter tidak valid.', [pagination.error]);
  }

  try {
    const result = await customerModel.findAllCustomers(pagination);
    return res.json({
      success: true,
      data: result.customers,
      meta: {
        page: pagination.page,
        limit: pagination.limit,
        total: result.total,
        total_pages: Math.ceil(result.total / pagination.limit),
      },
    });
  } catch (error) {
    return sendDatabaseError(res, error, 'getAllCustomers');
  }
};

const getCustomerById = async (req, res) => {
  try {
    const customer = await customerModel.findCustomerById(req.params.id);
    if (!customer) {
      return sendError(res, 404, 'NOT_FOUND', 'Pelanggan tidak ditemukan.');
    }
    return res.json({ success: true, data: customer });
  } catch (error) {
    return sendDatabaseError(res, error, 'getCustomerById');
  }
};

const createCustomer = async (req, res) => {
  const validationError = validateCustomerBody(req.body, { create: true });
  if (validationError) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Data pelanggan tidak valid.', [validationError]);
  }

  try {
    const customer = await customerModel.createCustomer(req.body);
    await createNotification({ category: 'customers', type: 'customer_created', title: 'Pelanggan baru ditambahkan', message: `Pelanggan ${customer.nama_pelanggan} berhasil ditambahkan.`, actorId: req.authUser.id_pengguna, entityType: 'customer', entityId: customer.id_pelanggan });
    return res.status(201).json({ success: true, data: customer });
  } catch (error) {
    return sendDatabaseError(res, error, 'createCustomer');
  }
};

const deleteCustomer = async (req, res) => {
  const { id } = req.params;

  try {
    const customer = await customerModel.findCustomerById(id);
    if (!customer) {
      return sendError(res, 404, 'NOT_FOUND', 'Pelanggan tidak ditemukan.');
    }

    if (await customerModel.hasSales(id)) {
      return sendError(
        res,
        409,
        'CUSTOMER_HAS_SALES',
        'Pelanggan yang memiliki riwayat penjualan tidak dapat dihapus.'
      );
    }

    const deleted = await customerModel.deleteCustomer(id);
    if (!deleted) {
      return sendError(res, 404, 'NOT_FOUND', 'Pelanggan tidak ditemukan.');
    }

    return res.json({
      success: true,
      message: 'Pelanggan berhasil dihapus.',
      data: { id_pelanggan: id },
    });
  } catch (error) {
    // Foreign key RESTRICT tetap menjadi pengaman jika transaksi dibuat
    // bersamaan setelah pemeriksaan hasSales.
    if (
      error?.code === 'SQLITE_CONSTRAINT' ||
      /FOREIGN KEY constraint failed/i.test(String(error?.message ?? ''))
    ) {
      return sendError(
        res,
        409,
        'CUSTOMER_HAS_SALES',
        'Pelanggan yang memiliki riwayat penjualan tidak dapat dihapus.'
      );
    }
    return sendDatabaseError(res, error, 'deleteCustomer');
  }
};

const updateCustomer = async (req, res) => {
  const validationError = validateCustomerBody(req.body);
  if (validationError) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Data pelanggan tidak valid.', [validationError]);
  }

  try {
    const customer = await customerModel.updateCustomer(req.params.id, req.body);
    if (!customer) {
      return sendError(res, 404, 'NOT_FOUND', 'Pelanggan tidak ditemukan.');
    }
    return res.json({ success: true, data: customer });
  } catch (error) {
    return sendDatabaseError(res, error, 'updateCustomer');
  }
};

module.exports = {
  getAllCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
};
