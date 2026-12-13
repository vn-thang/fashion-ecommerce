const prisma = require('../../config/database');
const { isLowStockTransition } = require('../../constants/inventory.constant');
const {
  INVENTORY_MESSAGES,
  INVENTORY_TYPE
} = require('./inventory.constants');

const STOCK_TRANSACTION_SELECT = {
  id: true,
  productVariantId: true,
  type: true,
  quantity: true,
  balanceAfter: true,
  note: true,
  createdBy: true,
  createdAt: true
};

const assertMatchingIdempotentOperation = ({
  existing,
  productVariantId,
  quantity,
  note,
  createdBy,
  type
}) => {
  if (
    existing.productVariantId !== productVariantId ||
    existing.quantity !== quantity ||
    existing.note !== note ||
    existing.createdBy !== createdBy ||
    existing.type !== type
  ) {
    throw new Error(INVENTORY_MESSAGES.IDEMPOTENCY_KEY_REUSED);
  }

  return {
    transaction: existing,
    previousStockQuantity: existing.balanceAfter - existing.quantity,
    stockQuantity: existing.balanceAfter,
    lowStockVariant: null,
    replayed: true
  };
};

const applyStockTransaction = async ({
  productVariantId,
  idempotencyKey,
  quantity,
  note,
  createdBy,
  type
}) => {
  const execute = async tx => {
    const existing = await tx.inventoryTransaction.findUnique({
      where: {
        idempotencyKey
      },
      select: STOCK_TRANSACTION_SELECT
    });

    if (existing) {
      return assertMatchingIdempotentOperation({
        existing,
        productVariantId,
        quantity,
        note,
        createdBy,
        type
      });
    }

    const variantBefore = await tx.productVariant.findUnique({
      where: {
        id: productVariantId
      },
      select: {
        id: true
      }
    });

    if (!variantBefore) {
      throw new Error(INVENTORY_MESSAGES.PRODUCT_VARIANT_NOT_FOUND);
    }

    const variant = await tx.productVariant.update({
      where: {
        id: productVariantId
      },
      data: {
        stockQuantity: {
          increment: quantity
        }
      },
      include: {
        product: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    if (variant.stockQuantity < 0) {
      throw new Error(INVENTORY_MESSAGES.STOCK_NOT_ENOUGH);
    }

    const transaction = await tx.inventoryTransaction.create({
      data: {
        productVariantId,
        idempotencyKey,
        type,
        quantity,
        balanceAfter: variant.stockQuantity,
        note,
        createdBy
      },
      select: STOCK_TRANSACTION_SELECT
    });

    const previousStockQuantity =
      variant.stockQuantity - quantity;
    const lowStockVariant = isLowStockTransition(
      previousStockQuantity,
      variant.stockQuantity
    )
      ? {
          productId: variant.productId,
          variantId: variant.id,
          productName: variant.product.name,
          sku: variant.sku,
          color: variant.color,
          size: variant.size,
          stockQuantity: variant.stockQuantity
        }
      : null;

    return {
      transaction,
      previousStockQuantity,
      stockQuantity: variant.stockQuantity,
      lowStockVariant,
      replayed: false
    };
  };

  try {
    return await prisma.$transaction(execute);
  } catch (error) {
    if (error.code !== 'P2002') {
      throw error;
    }

    const existing = await prisma.inventoryTransaction.findUnique({
      where: {
        idempotencyKey
      },
      select: STOCK_TRANSACTION_SELECT
    });

    if (!existing) {
      throw error;
    }

    return assertMatchingIdempotentOperation({
      existing,
      productVariantId,
      quantity,
      note,
      createdBy,
      type
    });
  }
};

const inventoryRepository = {
  findVariantById: async id => {
    return await prisma.productVariant.findUnique({
      where: {
        id
      },
      include: {
        product: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
  },

  importStockTransaction: async ({
    productVariantId,
    idempotencyKey,
    quantity,
    note,
    createdBy
  }) => {
    return await applyStockTransaction({
      productVariantId,
      idempotencyKey,
      quantity,
      note,
      createdBy,
      type: INVENTORY_TYPE.IMPORT
    });
  },

  exportStockTransaction: async ({
    productVariantId,
    idempotencyKey,
    quantity,
    note,
    createdBy
  }) => {
    return await applyStockTransaction({
      productVariantId,
      idempotencyKey,
      quantity: -quantity,
      note,
      createdBy,
      type: INVENTORY_TYPE.EXPORT
    });
  },

  adjustmentStockTransaction: async ({
    productVariantId,
    idempotencyKey,
    quantity,
    note,
    createdBy
  }) => {
    return await applyStockTransaction({
      productVariantId,
      idempotencyKey,
      quantity,
      note,
      createdBy,
      type: INVENTORY_TYPE.ADJUSTMENT
    });
  },

findTransactions: async ({
  skip,
  limit,
  where
}) => {
  const [transactions, totalItems] = await Promise.all([
    prisma.inventoryTransaction.findMany({
      where,
      skip,
      take: limit,
      orderBy: {
        createdAt: 'desc'
      },
      select: {
        ...STOCK_TRANSACTION_SELECT,
        variant: {
          select: {
            id: true,
            sku: true,
            color: true,
            size: true,
            stockQuantity: true,
            product: {
              select: {
                id: true,
                name: true
              }
            }
          }
        },
        user: {
          select: {
            id: true,
            fullName: true,
            email: true
          }
        }
      }
    }),
    prisma.inventoryTransaction.count({
      where
    })
  ]);

  return {
    transactions,
    totalItems
  };
},

  findTransactionById: async id => {
  return await prisma.inventoryTransaction.findUnique({
    where: {
      id
    },
    select: {
      ...STOCK_TRANSACTION_SELECT,
      variant: {
        select: {
          id: true,
          sku: true,
          color: true,
          size: true,
          stockQuantity: true,
          product: {
            select: {
              id: true,
              name: true
            }
          }
        }
      },
      user: {
        select: {
          id: true,
          fullName: true,
          email: true
        }
      }
    }
  });
},

findVariants: async ({
  where,
  skip = 0,
  take = 20
}) => {
  return await prisma.productVariant.findMany({
    where,
    skip,
    take,
    orderBy: [
      {
        product: {
          name: 'asc'
        }
      },
      {
        color: 'asc'
      },
      {
        size: 'asc'
      }
    ],
    select: {
      id: true,
      sku: true,
      color: true,
      size: true,
      price: true,
      stockQuantity: true,
      status: true,
      product: {
        select: {
          id: true,
          name: true,
          productCode: true,
          thumbnailUrl: true
        }
      }
    }
  });
},

countVariants: async ({ where }) => {
  return prisma.productVariant.count({ where });
},

  createAuditLog: async data => {
    return await prisma.auditLog.create({
      data
    });
  }
};

module.exports = inventoryRepository;