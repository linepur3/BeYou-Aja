const productModel = require('../models/productModel');
const { createNotification } = require('../services/notificationService');

const adjust = async (req, res, next) => {
  const { stok_baru, keterangan } = req.body ?? {};
  if (!Number.isInteger(stok_baru) || stok_baru < 0 || stok_baru > 1000000 || typeof keterangan !== 'string' || !keterangan.trim() || keterangan.trim().length > 300) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Stok baru harus bilangan bulat 0–1.000.000 dan alasan perubahan wajib diisi (maksimal 300 karakter).' } });
  }
  try {
    const result = await productModel.adjustStock(req.params.id, stok_baru, req.authUser.id_pengguna, keterangan?.trim());
    if (!result) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Produk tidak ditemukan.' } });
    if (result.unchanged) return res.status(400).json({ success: false, error: { code: 'NO_CHANGE', message: 'Stok baru sama dengan stok saat ini.' } });
    await createNotification({ category: 'stock', type: 'stock_adjusted', title: 'Stok produk disesuaikan', message: `Stok produk ${result.product.nama_produk} telah diubah.`, actorId: req.authUser.id_pengguna, entityType: 'product', entityId: req.params.id });
    return res.json({ success: true, data: result.product });
  } catch (error) { return next(error); }
};

const history = async (_req, res, next) => {
  try { return res.json({ success: true, data: await productModel.getStockHistory() }); }
  catch (error) { return next(error); }
};

const historyByProduct = async (req, res, next) => {
  try {
    const product = await productModel.findProductById(req.params.id);
    if (!product) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Produk tidak ditemukan.' } });
    return res.json({ success: true, data: await productModel.getProductStockHistory(req.params.id) });
  } catch (error) { return next(error); }
};

module.exports = { adjust, history, historyByProduct };
