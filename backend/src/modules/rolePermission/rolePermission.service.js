const rolePermissionRepository =
  require('./rolePermission.repository');

const EDITABLE_ROLES = ['Staff', 'Customer'];

const rolePermissionService = {
  getTemplates: async () => {
    return await rolePermissionRepository
      .getEditablePermissionTemplates();
  },

  updateTemplate: async ({
    roleName,
    permissionCodes,
    changedByUserId
  }) => {
    if (!EDITABLE_ROLES.includes(roleName)) {
      const error = new Error(
        'Chỉ có thể chỉnh sửa quyền của Staff hoặc Customer.'
      );
      error.statusCode = 400;
      throw error;
    }

    if (!Array.isArray(permissionCodes)) {
      const error = new Error(
        'Danh sách quyền không hợp lệ.'
      );
      error.statusCode = 400;
      throw error;
    }

    const uniquePermissionCodes = [
      ...new Set(permissionCodes)
    ];

    if (
      uniquePermissionCodes.some(
        code => typeof code !== 'string'
      )
    ) {
      const error = new Error(
        'Mã permission phải là chuỗi.'
      );
      error.statusCode = 400;
      throw error;
    }

    const role =
      await rolePermissionRepository.replaceRolePermissions({
        roleName,
        permissionCodes: uniquePermissionCodes,
        changedByUserId
      });

    if (!role) {
      const error = new Error(
        'Không tìm thấy role cần cập nhật.'
      );
      error.statusCode = 404;
      throw error;
    }

    return role;
  }
};

module.exports = rolePermissionService;
