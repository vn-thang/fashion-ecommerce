const express = require('express');
const router = express.Router();

const categoryAdminController = require('./category.admin.controller');
const categoryValidation = require('../category.validation');

const authMiddleware = require('../../../middlewares/auth.middleware');
const roleMiddleware = require('../../../middlewares/role.middleware');
const authorizePermission =
  roleMiddleware.authorizePermission;

router.use(authMiddleware);

router.post(
  '/',
  authorizePermission('categories.create'),
  categoryValidation.validateCreate,
  categoryAdminController.create
);

router.get(
  '/',
  authorizePermission('categories.read'),
  categoryAdminController.getAll
);

router.put(
  '/:id',
  authorizePermission('categories.update'),
  categoryValidation.validateUpdate,
  categoryAdminController.update
);

router.patch(
  '/:id/deactivate',
  authorizePermission('categories.update'),
  categoryValidation.validateId,
  categoryAdminController.deactivate
);

router.patch(
  '/:id/activate',
  authorizePermission('categories.update'),
  categoryValidation.validateId,
  categoryAdminController.activate
);

module.exports = router;