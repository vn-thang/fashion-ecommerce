const prisma = require('../../config/database');

const rolePermissionRepository = {
  getEditablePermissionTemplates: async () => {
    const [roles, permissions] = await Promise.all([
      prisma.role.findMany({
        where: {
          name: {
            in: ['Staff', 'Customer']
          }
        },
        orderBy: {
          name: 'asc'
        },
        include: {
          permissions: {
            include: {
              permission: true
            }
          }
        }
      }),
      prisma.permission.findMany({
        where: {
          code: {
            notIn: ['*', 'users.manage_roles', 'audit_logs.read']
          }
        },
        orderBy: {
          code: 'asc'
        }
      })
    ]);

    return {
      roles: roles.map(role => ({
        name: role.name,
        description: role.description,
        permissions: role.permissions.map(
          item => item.permission.code
        )
      })),
      permissions: permissions.map(permission => ({
        code: permission.code,
        description: permission.description
      }))
    };
  },

  replaceRolePermissions: async ({
    roleName,
    permissionCodes,
    changedByUserId
  }) => {
    return await prisma.$transaction(async tx => {
      const role = await tx.role.findUnique({
        where: {
          name: roleName
        },
        include: {
          permissions: {
            include: {
              permission: true
            }
          }
        }
      });

      if (!role) {
        return null;
      }

      const permissions = await tx.permission.findMany({
        where: {
          code: {
            in: permissionCodes
          },
          NOT: {
            code: {
              in: ['*', 'users.manage_roles', 'audit_logs.read']
            }
          }
        }
      });

      if (permissions.length !== permissionCodes.length) {
        const error = new Error(
          'Danh sách quyền chứa permission không hợp lệ.'
        );
        error.statusCode = 400;
        throw error;
      }

      const oldPermissionCodes = role.permissions
        .map(item => item.permission.code)
        .filter(code => code !== '*')
        .sort();
      const newPermissionCodes = permissions
        .map(permission => permission.code)
        .sort();

      await tx.rolePermission.deleteMany({
        where: {
          roleId: role.id
        }
      });

      if (permissions.length > 0) {
        await tx.rolePermission.createMany({
          data: permissions.map(permission => ({
            roleId: role.id,
            permissionId: permission.id
          }))
        });
      }

      await tx.auditLog.create({
        data: {
          userId: changedByUserId,
          action: 'UPDATE_ROLE_PERMISSIONS',
          entityName: 'Role',
          entityId: role.id,
          oldValues: {
            permissions: oldPermissionCodes
          },
          newValues: {
            permissions: newPermissionCodes
          }
        }
      });

      return {
        name: role.name,
        description: role.description,
        permissions: newPermissionCodes
      };
    });
  }
};

module.exports = rolePermissionRepository;
