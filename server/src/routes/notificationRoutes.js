const express = require('express');
const { requireAuth, allowRoles } = require('../middlewares/authMiddleware');
const controller = require('../controllers/notificationController');
const router = express.Router();

router.use(requireAuth, allowRoles('ADMIN'));
router.get('/', controller.list);
router.get('/preferences', controller.preferences);
router.put('/preferences', controller.updatePreferences);
router.patch('/read-all', controller.readAll);
router.patch('/:id/read', controller.readOne);
router.delete('/:id', controller.remove);

module.exports = router;
