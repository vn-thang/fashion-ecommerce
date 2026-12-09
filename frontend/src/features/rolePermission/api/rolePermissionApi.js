import axiosInstance from '../../../shared/api/axios';

export const rolePermissionApi = {
  getTemplates: () =>
    axiosInstance.get('/admin/role-permissions'),

  updateTemplate: (roleName, permissionCodes) =>
    axiosInstance.put(
      `/admin/role-permissions/${roleName}`,
      { permissionCodes }
    )
};
