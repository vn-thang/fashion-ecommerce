const express = require('express');
const router = express.Router();

const inventoryController = require('./inventory.controller');
const inventoryValidation = require('./inventory.validation');
const excelUpload = require('./inventory.excel.middleware');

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
  authorizePermission('inventory.read', 'inventory.export'),
  inventoryController.getVariants
);

router.get(
  '/excel/export-variants',
  authorizePermission('inventory.export'),
  inventoryController.getExportVariants
);

router.get(
  '/excel/import-template',
  authorizePermission('inventory.import'),
  inventoryController.downloadImportTemplate
);

router.post(
  '/excel/export-template',
  authorizePermission('inventory.export'),
  inventoryController.downloadExportTemplate
);

router.get(
  '/excel/stock-report',
  authorizePermission('inventory.read'),
  inventoryController.downloadStockReport
);

router.post(
  '/excel/import/preview',
  authorizePermission('inventory.import'),
  excelUpload,
  inventoryController.previewExcelImport
);

router.post(
  '/excel/import/commit',
  authorizePermission('inventory.import'),
  excelUpload,
  inventoryController.commitExcelImport
);

router.post(
  '/excel/export/preview',
  authorizePermission('inventory.export'),
  excelUpload,
  inventoryController.previewExcelExport
);

router.post(
  '/excel/export/commit',
  authorizePermission('inventory.export'),
  excelUpload,
  inventoryController.commitExcelExport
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