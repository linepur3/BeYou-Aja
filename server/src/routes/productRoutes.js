const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { requireAuth, allowRoles } = require('../middlewares/authMiddleware');

router.use(requireAuth);
router.get('/', allowRoles('ADMIN', 'SPG', 'KASIR'), productController.getAllProducts);
router.get('/:id', allowRoles('ADMIN', 'SPG', 'KASIR'), productController.getProductById);
router.post('/', allowRoles('ADMIN'), productController.createProduct);
router.put('/:id', allowRoles('ADMIN'), productController.updateProduct);
router.patch('/:id/status', allowRoles('ADMIN'), productController.updateProductStatus);
router.delete('/:id', allowRoles('ADMIN'), productController.deleteProduct);

module.exports = router;
