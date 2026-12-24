const express = require('express');
const router = express.Router();
const salesController = require('../controllers/salesController');
const { requireAuth, allowRoles } = require('../middlewares/authMiddleware');

router.use(requireAuth);
router.get('/', allowRoles('ADMIN', 'KASIR'), salesController.getAllSales);
router.post('/checkout-langsung', allowRoles('KASIR'), salesController.directCheckout);
router.get('/:id', allowRoles('ADMIN', 'KASIR'), salesController.getSaleById);
router.patch('/:id/status', allowRoles('ADMIN'), salesController.updateSaleStatus);

module.exports = router;
