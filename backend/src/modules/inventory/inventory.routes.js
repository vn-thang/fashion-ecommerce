const express = require('express');
const router = express.Router();

const inventoryController = require('./inventory.controller');
const inventoryValidation = require('./inventory.validation');

const authenticate = require('../../middlewares/auth.middleware');
const authorize = require('../../middlewares/role.middleware');
const { authorizePermission } = authorize;

router.use(authenticate);

router.get(
  '/',
  authorizePermission('inventory.read'),
  inventoryController.getTransactions
);

router.get(
  '/variants',
  authorizePermission('inventory.read'),
  inventoryController.getVariants
);

router.get(
  '/:id',
  authorizePermission('inventory.read'),
  inventoryController.getTransactionDetail
);

router.post(
  '/import',
  authorizePermission('inventory.import'),
  inventoryValidation.validateImport,
  inventoryController.importStock
);

router.post(
  '/export',
  authorizePermission('inventory.export'),
  inventoryValidation.validateExport,
  inventoryController.exportStock
);

router.post(
  '/adjust',
  authorizePermission('inventory.adjust'),
  inventoryValidation.validateAdjustment,
  inventoryController.adjustStock
);

module.exports = router;