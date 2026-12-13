const assert = require('node:assert/strict');
const test = require('node:test');

const notificationRepository =
  require('../src/modules/notification/notification.repository');
const notificationService =
  require('../src/modules/notification/notification.service');
const { TYPE } =
  require('../src/modules/notification/notification.constants');

test('operational notifications target users with the matching workflow permission', async () => {
  const originalFindUsers =
    notificationRepository.findUsersWithPermissions;
  const originalCreateNotification =
    notificationService.createNotification;
  const requestedPermissions = [];
  const createdNotifications = [];

  notificationRepository.findUsersWithPermissions =
    async permission => {
      requestedPermissions.push(permission);
      return [{ id: 'staff-user-id' }];
    };
  notificationService.createNotification =
    async notification => {
      createdNotifications.push(notification);
    };

  const cases = [
    [TYPE.ADMIN_NEW_ORDER, ['orders.read', 'orders.update']],
    [TYPE.ADMIN_PAYMENT_SUCCESS, ['payments.read']],
    [
      TYPE.ADMIN_RETURN_REQUESTED,
      ['returns.read', 'returns.update']
    ],
    [TYPE.ADMIN_CHAT_HANDOFF, ['chat.read']],
    [
      TYPE.ADMIN_LOW_STOCK,
      ['inventory.read', 'inventory.import']
    ]
  ];

  try {
    for (const [type, permission] of cases) {
      const result =
        await notificationService.notifyOperationalUsers({
        title: 'Hoạt động mới',
        content: 'Cần nhân viên xử lý.',
        type
      });

      assert.deepEqual(result, {
        recipientCount: 1,
        successfulCount: 1,
        failedCount: 0
      });
      assert.deepEqual(
        requestedPermissions.at(-1),
        permission
      );
      assert.equal(
        createdNotifications.at(-1).userId,
        'staff-user-id'
      );
      assert.equal(
        createdNotifications.at(-1).type,
        type
      );
    }
  } finally {
    notificationRepository.findUsersWithPermissions =
      originalFindUsers;
    notificationService.createNotification =
      originalCreateNotification;
  }
});
