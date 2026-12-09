const assert = require('node:assert/strict');
const test = require('node:test');

const rolePermissionRepository =
  require('../src/modules/rolePermission/rolePermission.repository');
const rolePermissionService =
  require('../src/modules/rolePermission/rolePermission.service');

test('prevents changing Admin role permissions', async () => {
  await assert.rejects(
    rolePermissionService.updateTemplate({
      roleName: 'Admin',
      permissionCodes: [],
      changedByUserId: 'admin-user-id'
    }),
    error => error.statusCode === 400
  );
});

test('rejects permission updates that are not arrays', async () => {
  await assert.rejects(
    rolePermissionService.updateTemplate({
      roleName: 'Staff',
      permissionCodes: 'orders.read',
      changedByUserId: 'admin-user-id'
    }),
    error => error.statusCode === 400
  );
});

test('deduplicates permission codes before replacing a role template', async () => {
  const originalReplace =
    rolePermissionRepository.replaceRolePermissions;
  let receivedInput;

  rolePermissionRepository.replaceRolePermissions =
    async input => {
      receivedInput = input;
      return {
        name: input.roleName,
        permissions: input.permissionCodes
      };
    };

  try {
    await rolePermissionService.updateTemplate({
      roleName: 'Staff',
      permissionCodes: [
        'orders.read',
        'orders.read',
        'chat.read'
      ],
      changedByUserId: 'admin-user-id'
    });

    assert.deepEqual(receivedInput, {
      roleName: 'Staff',
      permissionCodes: ['orders.read', 'chat.read'],
      changedByUserId: 'admin-user-id'
    });
  } finally {
    rolePermissionRepository.replaceRolePermissions =
      originalReplace;
  }
});
