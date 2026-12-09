const express = require('express');
const router = express.Router();

const authMiddleware = require('../../middlewares/auth.middleware'); 
const roleMiddleware = require('../../middlewares/role.middleware');

const flashSaleController = require('./flashSale.controller');
const flashSaleValidation = require('./flashSale.validation');

const flashSaleVariantController = require('./flashSaleVariant.controller');
const flashSaleVariantValidation = require('./flashSaleVariant.validation');


router.get(
  '/active',
  flashSaleController.getActive
);

router.get(
  '/customer',
  flashSaleController.getCustomerFlashSale
);
router.get(
  '/:flashSaleId/variants/available',
  flashSaleVariantValidation.validateFlashSaleId,
  flashSaleVariantValidation.validateAvailable,
  flashSaleVariantController.getAvailableVariants
);

router.use(authMiddleware);
const authorizePermission =
  roleMiddleware.authorizePermission;
router.post(
  '/',
  authorizePermission('flash_sales.create'),
  flashSaleValidation.validateCreate,
  flashSaleController.create
);

router.get(
  '/',
  authorizePermission('flash_sales.read'),
  flashSaleController.getAll
);

router.get(
  '/:id',
  authorizePermission('flash_sales.read'),
  flashSaleValidation.validateDelete,
  flashSaleController.getById
);

router.put(
  '/:id',
  authorizePermission('flash_sales.update'),
  flashSaleValidation.validateUpdate,
  flashSaleController.update
);

router.delete(
  '/:id',
  authorizePermission('flash_sales.delete'),
  flashSaleValidation.validateDelete,
  flashSaleController.disable
);

router.get(
  '/:flashSaleId/variants',
  authorizePermission('flash_sales.read'),
  flashSaleVariantValidation.validateFlashSaleId,
  flashSaleVariantController.getAll
);

router.get(
  '/variants/:id',
  authorizePermission('flash_sales.read'),
  flashSaleVariantValidation.validateId,
  flashSaleVariantController.getById
);

router.post(
  '/:flashSaleId/variants',
  authorizePermission('flash_sales.update'),
  flashSaleVariantValidation.validateCreate,
  flashSaleVariantController.addVariants
);

router.put(
  '/variants/:id',
  authorizePermission('flash_sales.update'),
  flashSaleVariantValidation.validateUpdate,
  flashSaleVariantController.update
);

router.delete(
  '/variants/:id',
  authorizePermission('flash_sales.delete'),
  flashSaleVariantValidation.validateId,
  flashSaleVariantController.remove
);

module.exports = router;