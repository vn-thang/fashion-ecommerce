const express = require('express');
const router = express.Router();
const brandAdminController = require('./brandAdmin.controller');
const brandValidation = require('../brand.validation');
const uploadMiddleware = require('../../../middlewares/upload.middleware');
const authMiddleware = require('../../../middlewares/auth.middleware'); 
const roleMiddleware = require('../../../middlewares/role.middleware');
const { uploadBrandImage } = require('../../../config/cloudinary');
const authorizePermission =
  roleMiddleware.authorizePermission;

router.use(authMiddleware); 

router.post(
  '/',
  authorizePermission('brands.create'),
  uploadMiddleware.single(uploadBrandImage, 'logo'),
  brandValidation.validateCreate,
  brandAdminController.create
);

router.get(
  '/',
  authorizePermission('brands.read'),
  brandAdminController.getAll
);

router.put(
  '/:id',
  authorizePermission('brands.update'),
  uploadMiddleware.single(uploadBrandImage, 'logo'),
  brandValidation.validateUpdate,
  brandAdminController.update
);

router.patch(
  '/:id/deactivate',
  authorizePermission('brands.update'),
  brandValidation.validateId,
  brandAdminController.deactivate
);

router.patch(
  '/:id/activate',
  authorizePermission('brands.update'),
  brandValidation.validateId,
  brandAdminController.activate
);

module.exports = router;