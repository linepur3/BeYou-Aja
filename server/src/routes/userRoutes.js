const express = require('express');
const authController = require('../controllers/authController');
const { requireAuth, allowRoles } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.use(requireAuth, allowRoles('ADMIN'));
router.get('/', authController.listUsers);
router.post('/', authController.registerUser);
router.patch('/:id/email', authController.updateUserEmail);
router.patch('/:id/roles', authController.updateUserRoles);
router.patch('/:id/password', authController.adminUpdateUserPassword);
router.patch('/:id/status', authController.updateUserStatus);

module.exports = router;
