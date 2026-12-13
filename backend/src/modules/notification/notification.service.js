const notificationRepository = require('./notification.repository');
const {
  MESSAGES,
  TYPE,
  ADMIN
} = require('./notification.constants');
const { getPagination, getPaginationMetadata } = require('../../utils/pagination');
const fcmService = require('./fcm.service');

const DEFAULT_LIMIT = 10;
const OPERATIONAL_PERMISSIONS = {
  [TYPE.ADMIN_NEW_ORDER]: ['orders.read', 'orders.update'],
  [TYPE.ADMIN_ORDER_CANCELLED]: ['orders.read', 'orders.update'],
  [TYPE.ADMIN_PAYMENT_SUCCESS]: ['payments.read'],
  [TYPE.ADMIN_PAYMENT_CANCELLED]: ['payments.read'],
  [TYPE.ADMIN_PAYMENT_FAILED]: ['payments.read'],
  [TYPE.ADMIN_NEW_REVIEW]: ['reviews.read', 'reviews.update'],
  [TYPE.ADMIN_RETURN_REQUESTED]: ['returns.read', 'returns.update'],
  [TYPE.ADMIN_CHAT_HANDOFF]: ['chat.read'],
  [TYPE.ADMIN_LOW_STOCK]: ['inventory.read', 'inventory.import']
};

const notificationService = {
  notifyLowStockVariant: async variant => {
    if (!variant?.variantId || !variant?.productId) {
      throw new Error('Thông tin biến thể sắp hết hàng không hợp lệ.');
    }

    await notificationService.notifyOperationalUsers({
      title: ADMIN.LOW_STOCK_TITLE,
      content: ADMIN.LOW_STOCK_CONTENT(variant),
      type: TYPE.ADMIN_LOW_STOCK,
      data: {
        productId: variant.productId,
        variantId: variant.variantId,
        productName: variant.productName,
        sku: variant.sku || '',
        color: variant.color || '',
        size: variant.size || '',
        stockQuantity: variant.stockQuantity
      }
    });
  },

  createNotification: async ({ userId, title, content, type, data = {} }) => {
    if (!userId) {
      throw new Error(MESSAGES.USER_ID_REQUIRED);
    }

    if (!title || !title.trim()) {
      throw new Error(MESSAGES.TITLE_REQUIRED);
    }

    if (!content || !content.trim()) {
      throw new Error(MESSAGES.CONTENT_REQUIRED);
    }

    const notification = await notificationRepository.create({
      userId,
      title: title.trim(),
      content: content.trim(),
      type
    });

    const devices = await notificationRepository.findDevicesByUserId(userId);
    await Promise.allSettled(
      devices.map(async device => {
        try {
          await fcmService.sendToToken({
            token: device.token,
            title: title.trim(),
            body: content.trim(),
            data: {
              ...data,
              notificationId: notification.id,
              type
            }
          });
        } catch (error) {
          console.error(
            `FCM failed for device ${device.id}:`,
            error.message
          );

          if (
            error.code === 'messaging/registration-token-not-registered' ||
            error.code === 'messaging/invalid-registration-token'
          ) {
            await notificationRepository.removeDeviceToken({
              userId,
              token: device.token
            });
          }
        }
      })
    );

    return notification;
  },

  getMyNotifications: async (userId, queryParams = {}) => {
    const {
      page: rawPage,
      limit: rawLimit,
      category
    } = queryParams;

    const { page, limit, skip } = getPagination(
      rawPage,
      rawLimit,
      DEFAULT_LIMIT
    );

    const [{ notifications, totalItems }, unreadCount] = await Promise.all([
      notificationRepository.findAllByUser({
        userId,
        skip,
        take: limit,
        category
      }),
      notificationRepository.countUnreadByUser(userId)
    ]);

    return {
      notifications,
      unreadCount,
      pagination: getPaginationMetadata(totalItems, page, limit)
    };
  },

  getUnreadCount: async userId => {
    return await notificationRepository.countUnreadByUser(userId);
  },

  markAsRead: async (id, userId) => {
    const notification = await notificationRepository.findById(id);

    if (!notification || notification.userId !== userId) {
      throw new Error(MESSAGES.NOT_FOUND);
    }

    if (notification.isRead) {
      return notification;
    }

    await notificationRepository.markAsRead(id, userId);

    return {
      ...notification,
      isRead: true
    };
  },

  markAllAsRead: async userId => {
    return await notificationRepository.markAllAsRead(userId);
  },

  registerDeviceToken: async ({ userId, token, deviceType }) => {
    if (!token) {
      throw new Error(MESSAGES.TOKEN_REQUIRED);
    }

    return await notificationRepository.saveDeviceToken({
      userId,
      token,
      deviceType
    });
  },

  removeDeviceToken: async ({ userId, token }) => {
    if (!token) {
      throw new Error(MESSAGES.TOKEN_REQUIRED);
    }

    return await notificationRepository.removeDeviceToken({
      userId,
      token
    });
  },

  notifyAllUsers: async ({
  title,
  content,
  type,
  data = {}
}) => {
  if (!title || !title.trim()) {
    throw new Error(MESSAGES.TITLE_REQUIRED);
  }

  if (!content || !content.trim()) {
    throw new Error(MESSAGES.CONTENT_REQUIRED);
  }

  const users =
    await notificationRepository.findAllUserIds();

  await Promise.allSettled(
    users.map(user =>
      notificationService.createNotification({
        userId: user.id,
        title,
        content,
        type,
        data
      })
    )
  );
},

  notifyOperationalUsers: async ({
    title,
    content,
    type,
    data = {}
  }) => {
    if (!title || !title.trim()) {
      throw new Error(MESSAGES.TITLE_REQUIRED);
    }

    if (!content || !content.trim()) {
      throw new Error(MESSAGES.CONTENT_REQUIRED);
    }

    const permission = OPERATIONAL_PERMISSIONS[type];
    if (!permission) {
      throw new Error(
        `Không tìm thấy quyền xử lý cho loại thông báo ${type}.`
      );
    }

    const users =
      await notificationRepository.findUsersWithPermissions(
        permission
      );

    const results = await Promise.allSettled(
      users.map(user =>
        notificationService.createNotification({
          userId: user.id,
          title,
          content,
          type,
          data
        })
      )
    );

    const failures = results.filter(
      result => result.status === 'rejected'
    );
    if (failures.length > 0) {
      console.error(
        `[NOTIFICATION] Failed to notify ${failures.length} operational user(s) for ${type}.`,
        failures.map(result => result.reason)
      );
    }

    return {
      recipientCount: users.length,
      successfulCount: results.length - failures.length,
      failedCount: failures.length
    };
  },
};

module.exports = notificationService;