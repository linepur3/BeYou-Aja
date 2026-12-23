const express = require('express');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.post('/login', authController.login);
router.post('/initial-setup', authController.completeInitialSetup);
router.post('/password/reset/request', authController.requestPasswordReset);
router.post('/password/reset', authController.resetPassword);
router.get('/me', requireAuth, authController.me);
router.patch('/email', requireAuth, authController.updateOwnEmail);
router.patch('/password/change', requireAuth, authController.changeOwnPassword);
router.post('/logout', requireAuth, authController.logout);

module.exports = router;
