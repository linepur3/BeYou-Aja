const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { requireAuth, allowRoles } = require('../middlewares/authMiddleware');

router.use(requireAuth);
router.get('/', allowRoles('ADMIN', 'SPG', 'KASIR'), orderController.getAll);
router.post('/', allowRoles('SPG', 'ADMIN'), orderController.create);
router.get('/:id', allowRoles('ADMIN', 'SPG', 'KASIR'), orderController.getById);
router.put('/:id', allowRoles('ADMIN', 'SPG'), orderController.update);
router.post('/:id/items', allowRoles('ADMIN', 'SPG'), orderController.addItem);
router.put('/:id/items/:detailId', allowRoles('ADMIN', 'SPG'), orderController.updateItem);
router.delete('/:id/items/:detailId', allowRoles('ADMIN', 'SPG'), orderController.deleteItem);
router.put('/:id/kirim', allowRoles('ADMIN', 'SPG'), orderController.send);
router.put('/:id/klaim', allowRoles('KASIR'), orderController.claim);
router.put('/:id/lepas', allowRoles('KASIR'), orderController.release);
router.get('/:id/validasi', allowRoles('ADMIN', 'KASIR'), orderController.validate);
router.put('/:id/batal', allowRoles('ADMIN', 'SPG', 'KASIR'), orderController.cancel);
router.delete('/:id', allowRoles('ADMIN', 'SPG'), orderController.remove);
router.post('/:id/checkout', allowRoles('KASIR'), orderController.checkout);

module.exports = router;
