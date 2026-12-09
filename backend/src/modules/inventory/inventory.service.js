const inventoryRepository = require('./inventory.repository');
const {
  INVENTORY_MESSAGES
} = require('./inventory.constants');
const paginationHelper = require('../../utils/pagination');
const auditLogService = require('../auditLog/auditLog.service');
const notificationService = require('../notification/notification.service');

const notifyLowStock = async variant => {
  if (!variant) {
    return;
  }

  try {
    await notificationService.notifyLowStockVariant(variant);
  } catch (error) {
    console.error(
      'Low-stock notification failed:',
      error.message
    );
  }
};

const createInventoryAuditLog = async ({
  userId,
  action,
  productVariantId,
  quantity,
  previousStockQuantity,
  stockQuantity
}) => {
  await auditLogService.createAuditLog({
    userId,
    action,
    entityName: 'ProductVariant',
    entityId: productVariantId,
    oldValues: {
      stockQuantity: previousStockQuantity
    },
    newValues: {
      stockQuantity,
      quantity
    }
  });
};

const inventoryService = {
  importStock: async (data, userId) => {
    const quantity = Number(data.quantity);
    const result = await inventoryRepository.importStockTransaction({
      productVariantId: data.productVariantId,
      idempotencyKey: data.idempotencyKey,
      quantity,
      note: data.note || 'Nhập kho',
      createdBy: userId
    });

    if (result.replayed) {
      return result.transaction;
    }

    await notifyLowStock(result.lowStockVariant);
    await createInventoryAuditLog({
      userId,
      action: 'IMPORT_STOCK',
      productVariantId: data.productVariantId,
      quantity,
      previousStockQuantity: result.previousStockQuantity,
      stockQuantity: result.stockQuantity
    });

    return result.transaction;
  },

  exportStock: async (data, userId) => {
    const quantity = Number(data.quantity);
    const result = await inventoryRepository.exportStockTransaction({
      productVariantId: data.productVariantId,
      idempotencyKey: data.idempotencyKey,
      quantity,
      note: data.note.trim(),
      createdBy: userId
    });

    if (result.replayed) {
      return result.transaction;
    }

    await notifyLowStock(result.lowStockVariant);
    await createInventoryAuditLog({
      userId,
      action: 'EXPORT_STOCK',
      productVariantId: data.productVariantId,
      quantity: -quantity,
      previousStockQuantity: result.previousStockQuantity,
      stockQuantity: result.stockQuantity
    });

    return result.transaction;
  },

  adjustStock: async (data, userId) => {
    const quantity = Number(data.quantity);
    const result =
      await inventoryRepository.adjustmentStockTransaction({
        productVariantId: data.productVariantId,
        idempotencyKey: data.idempotencyKey,
        quantity,
        note: data.note || 'Điều chỉnh tồn kho',
        createdBy: userId
      });

    if (result.replayed) {
      return result.transaction;
    }

    await notifyLowStock(result.lowStockVariant);
    await createInventoryAuditLog({
      userId,
      action: 'ADJUST_STOCK',
      productVariantId: data.productVariantId,
      quantity,
      previousStockQuantity: result.previousStockQuantity,
      stockQuantity: result.stockQuantity
    });

    return result.transaction;
  },

getTransactions: async query => {
  const { page, limit, skip } =
    paginationHelper.getPagination(
      query.page,
      query.limit
    );

  const where = {};

  if (query.type) {
    where.type = query.type;
  }

  if (query.productVariantId) {
    where.productVariantId = query.productVariantId;
  }

  if (query.startDate || query.endDate) {
    where.createdAt = {};

    if (query.startDate) {
      where.createdAt.gte = new Date(query.startDate);
    }

    if (query.endDate) {
      const endDate = new Date(query.endDate);
      endDate.setHours(23, 59, 59, 999);
      where.createdAt.lte = endDate;
    }
  }

  if (query.keyword) {
    where.OR = [
      {
        variant: {
          sku: {
            contains: query.keyword,
            mode: 'insensitive'
          }
        }
      },
      {
        variant: {
          product: {
            name: {
              contains: query.keyword,
              mode: 'insensitive'
            }
          }
        }
      }
    ];
  }

  const { transactions, totalItems } =
    await inventoryRepository.findTransactions({
      skip,
      limit,
      where
    });

  return {
    transactions,
    pagination:
      paginationHelper.getPaginationMetadata(
        totalItems,
        page,
        limit
      )
  };
},

  getTransactionDetail: async id => {
    const transaction =
      await inventoryRepository.findTransactionById(id);

    if (!transaction) {
      throw new Error(MESSAGES.TRANSACTION_NOT_FOUND);
    }

    return transaction;
  },

getVariants: async keyword => {
  if (!keyword || !keyword.trim()) {
    return [];
  }

  const keywords = keyword
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const where = {
    OR: [
      {
        sku: {
          contains: keyword.trim(),
          mode: 'insensitive'
        }
      },
      {
        product: {
          AND: keywords.map(word => ({
            name: {
              contains: word,
              mode: 'insensitive'
            }
          }))
        }
      }
    ]
  };

  return inventoryRepository.findVariants({
    where,
    take: 30
  });
},
};

module.exports = inventoryService;