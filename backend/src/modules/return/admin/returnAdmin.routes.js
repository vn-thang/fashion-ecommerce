const express = require('express');

const router = express.Router();

const returnAdminController =
  require('./returnAdmin.controller');

const returnValidation =
  require('../return.validation');

const authMiddleware =
  require('../../../middlewares/auth.middleware');

const roleMiddleware =
  require('../../../middlewares/role.middleware');
const authorizePermission =
  roleMiddleware.authorizePermission;

router.use(authMiddleware);

router.get(
  '/',
  authorizePermission('returns.read'),
  returnAdminController.getAll
);

router.get(
  '/:id',
  authorizePermission('returns.read'),
  returnValidation.validateId,
  returnAdminController.getById
);

router.patch(
  '/:id/approve',
  authorizePermission('returns.update'),
  returnValidation.validateId,
  returnAdminController.approve
);

router.patch(
  '/:id/reject',
  authorizePermission('returns.update'),
  returnValidation.validateId,
  returnValidation.validateReject,
  returnAdminController.reject
);

router.patch(
  '/:id/received',
  authorizePermission('returns.update'),
  returnValidation.validateId,
  returnAdminController.received
);

router.patch(
  '/:id/complete',
  authorizePermission('returns.update'),
  returnValidation.validateId,
  returnAdminController.complete
);

module.exports = router;