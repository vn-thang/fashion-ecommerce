const express = require('express');

const router = express.Router();

const authenticate =
  require('../../../middlewares/auth.middleware');

const checkRole =
  require('../../../middlewares/role.middleware');
const authorizePermission =
  checkRole.authorizePermission;

const paymentValidation =
  require('../payment.validation');

const paymentAdminController =
  require('./payment.admin.controller');

router.get(
  '/',
  authenticate,
  authorizePermission('payments.read'),
  paymentAdminController.getPayments
);

router.get(
  '/:id',
  authenticate,
  authorizePermission('payments.read'),
  paymentValidation.validatePaymentId,
  paymentAdminController.getPaymentDetail
);

module.exports = router;