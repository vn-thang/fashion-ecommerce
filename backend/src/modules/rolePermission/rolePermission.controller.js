const rolePermissionService =
  require('./rolePermission.service');
const {
  sendSuccess,
  sendError
} = require('../../utils/response');

const rolePermissionController = {
  getTemplates: async (req, res) => {
    try {
      const result =
        await rolePermissionService.getTemplates();

      return sendSuccess(
        res,
        200,
        'Tải danh sách phân quyền thành công!',
        result
      );
    } catch (error) {
      return sendError(res, 500, error.message);
    }
  },

  updateTemplate: async (req, res) => {
    try {
      const result =
        await rolePermissionService.updateTemplate({
          roleName: req.params.roleName,
          permissionCodes: req.body.permissionCodes,
          changedByUserId: req.user.userId
        });

      return sendSuccess(
        res,
        200,
        'Cập nhật quyền cho role thành công!',
        result
      );
    } catch (error) {
      return sendError(
        res,
        error.statusCode || 500,
        error.message
      );
    }
  }
};

module.exports = rolePermissionController;
