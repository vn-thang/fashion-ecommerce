const express = require('express');

const router = express.Router();

const adminUserController = require('../admin/adminUser.controller');
const userValidation = require('../user.validation');

const authenticate = require('../../../middlewares/auth.middleware');
const authorize = require('../../../middlewares/role.middleware');
const authorizePermission =
  authorize.authorizePermission;

router.use(authenticate);

router.get(
  '/',
  authorizePermission('users.read'),
  adminUserController.getAllUsers
);

router.get(
  '/:userId',
  authorizePermission('users.read'),
  userValidation.validateUserId,
  adminUserController.getUserDetail
);

router.patch(
  '/:userId/status',
  authorizePermission('users.update'),
  userValidation.validateUserId,
  userValidation.validateUserStatus,
  adminUserController.updateUserStatus
);

router.patch(
  '/:userId/role',
  authorize('Admin'),
  userValidation.validateUserId,
  userValidation.validateUserRole,
  adminUserController.updateUserRole
);

module.exports = router;