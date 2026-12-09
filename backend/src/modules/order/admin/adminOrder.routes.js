const express = require('express');

const router = express.Router();

const authenticate =
  require('../../../middlewares/auth.middleware');

const checkRole =
  require('../../../middlewares/role.middleware');
const authorizePermission =
  checkRole.authorizePermission;

const orderValidation =
  require('../order.validation');

const adminOrderController =
  require('./adminOrder.controller');

router.get(
  '/',
  authenticate,
  authorizePermission('orders.read'),
  adminOrderController.getAllOrdersForAdmin
);

router.get(
  '/:id',
  authenticate,
  authorizePermission('orders.read'),
  orderValidation.validateOrderId,
  adminOrderController.getOrderDetailForAdmin
);

router.patch(
  '/:id/status',
  authenticate,
  authorizePermission('orders.update'),
  orderValidation.validateOrderId,
  adminOrderController.updateOrderStatus
);

router.patch(
  '/:id/cancel',
  authenticate,
  authorizePermission('orders.delete'),
  orderValidation.validateOrderId,
  adminOrderController.cancelOrder
);

module.exports = router;