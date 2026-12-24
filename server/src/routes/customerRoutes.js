const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customerController');
const { requireAuth, allowRoles } = require('../middlewares/authMiddleware');

router.use(requireAuth);
router.get('/', allowRoles('ADMIN', 'SPG', 'KASIR'), customerController.getAllCustomers);
router.get('/:id', allowRoles('ADMIN', 'SPG', 'KASIR'), customerController.getCustomerById);
router.post('/', allowRoles('ADMIN', 'SPG', 'KASIR'), customerController.createCustomer);
router.put('/:id', allowRoles('ADMIN', 'SPG'), customerController.updateCustomer);
router.delete('/:id', allowRoles('ADMIN'), customerController.deleteCustomer);

module.exports = router;
