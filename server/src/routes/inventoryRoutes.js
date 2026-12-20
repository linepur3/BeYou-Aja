const express = require('express');
const { requireAuth, allowRoles } = require('../middlewares/authMiddleware');
const controller = require('../controllers/inventoryController');
const router = express.Router();

router.use(requireAuth, allowRoles('ADMIN'));
router.get('/riwayat', controller.history);
router.get('/:id/riwayat', controller.historyByProduct);
router.put('/:id', controller.adjust);

module.exports = router;
