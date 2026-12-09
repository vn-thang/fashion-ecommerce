const express = require('express');
const router = express.Router();

const productAdminController = require('./product.admin.controller');
const productValidation = require('../product.validation');

const uploadMiddleware = require('../../../middlewares/upload.middleware');
const { uploadProductImage } = require('../../../config/cloudinary');

const authenticate = require('../../../middlewares/auth.middleware');
const authorize = require('../../../middlewares/role.middleware');
const authorizePermission =
  authorize.authorizePermission;

const adminGuard = [authenticate];

router.post(
  '/',
  adminGuard,
  authorizePermission('products.create'),
  uploadMiddleware.single(uploadProductImage, 'thumbnail'),
  productValidation.validateCreateProduct,
  productAdminController.createProduct
);

router.get(
  '/',
  adminGuard,
  authorizePermission('products.read'),
  productAdminController.getAll
);

router.get(
  '/:id',
  adminGuard,
  authorizePermission('products.read'),
  productValidation.validateId,
  productAdminController.getById
);

router.put(
  '/:id',
  adminGuard,
  authorizePermission('products.update'),
  uploadMiddleware.single(uploadProductImage, 'thumbnail'),
  productValidation.validateUpdateProduct,
  productAdminController.updateProduct
);

router.delete(
  '/:id',
  adminGuard,
  authorizePermission('products.delete'),
  productValidation.validateId,
  productAdminController.deleteProduct
);

router.post(
  '/:productId/images',
  adminGuard,
  authorizePermission('products.update'),
  uploadMiddleware.array(uploadProductImage, 'images', 8),
  productValidation.validateUploadAlbum,
  productAdminController.uploadAlbum
);

router.delete(
  '/:productId/images/:imageId',
  adminGuard,
  authorizePermission('products.delete'),
  productValidation.validateImageParams,
  productAdminController.deleteImage
);

router.post(
  '/:productId/variants',
  adminGuard,
  authorizePermission('products.create'),
  productValidation.validateCreateVariant,
  productAdminController.createVariant
);

router.put(
  '/variants/:id',
  adminGuard,
  authorizePermission('products.update'),
  productValidation.validateId,
  productAdminController.updateVariant
);

router.delete(
  '/variants/:id',
  adminGuard,
  authorizePermission('products.delete'),
  productValidation.validateId,
  productAdminController.deleteVariant
);

router.patch(
  '/variants/:id/activate',
  adminGuard,
  authorizePermission('products.update'),
  productValidation.validateId,
  productAdminController.activateVariant
);

module.exports = router;