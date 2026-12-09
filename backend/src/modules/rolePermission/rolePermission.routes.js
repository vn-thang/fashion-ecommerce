const express = require('express');

const router = express.Router();
const authenticate =
  require('../../middlewares/auth.middleware');
const authorize =
  require('../../middlewares/role.middleware');
const rolePermissionController =
  require('./rolePermission.controller');

router.use(authenticate, authorize('Admin'));

router.get(
  '/',
  rolePermissionController.getTemplates
);

router.put(
  '/:roleName',
  rolePermissionController.updateTemplate
);

module.exports = router;
