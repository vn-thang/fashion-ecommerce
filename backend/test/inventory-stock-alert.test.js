const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const test = require('node:test');

const {
  LOW_STOCK_THRESHOLD,
  isLowStockTransition
} = require('../src/constants/inventory.constant');
const {
  ADMIN: ADMIN_NOTIFICATIONS
} = require('../src/modules/notification/notification.constants');

test('low-stock alert is emitted only when stock crosses the threshold', () => {
  assert.equal(LOW_STOCK_THRESHOLD, 5);
  assert.equal(isLowStockTransition(6, 5), true);
  assert.equal(isLowStockTransition(5, 4), false);
  assert.equal(isLowStockTransition(5, 6), false);
  assert.equal(isLowStockTransition(0, 0), false);
});

test('admin notification content includes variant and remaining-stock details', () => {
  const content = ADMIN_NOTIFICATIONS.LOW_STOCK_CONTENT({
    productName: 'Áo khoác',
    sku: 'JACKET-BLK-M',
    color: 'Đen',
    size: 'M',
    stockQuantity: 5
  });

  assert.match(content, /Áo khoác/);
  assert.match(content, /JACKET-BLK-M/);
  assert.match(content, /Đen/);
  assert.match(content, /size: M/);
  assert.match(content, /còn 5 sản phẩm/);
});

const repositoryPath = path.resolve(
  __dirname,
  '../src/modules/inventory/inventory.repository.js'
);
const databasePath = path.resolve(
  __dirname,
  '../src/config/database.js'
);

const databaseState = {
  stock: 8,
  transactions: new Map(),
  failTransactionCreate: false
};

const fakePrisma = {
  $transaction: async callback => {
    const previousStock = databaseState.stock;
    const previousTransactions = new Map(databaseState.transactions);

    try {
      return await callback({
        productVariant: {
          findUnique: async () => ({
            id: 'variant-1',
            stockQuantity: databaseState.stock
          }),
          update: async ({ data }) => {
            databaseState.stock += data.stockQuantity.increment;

            return {
              id: 'variant-1',
              productId: 'product-1',
              sku: 'JACKET-BLK-M',
              color: 'Đen',
              size: 'M',
              stockQuantity: databaseState.stock,
              product: {
                id: 'product-1',
                name: 'Áo khoác'
              }
            };
          }
        },
        inventoryTransaction: {
          findUnique: async ({ where }) =>
            databaseState.transactions.get(
              where.idempotencyKey
            ) || null,
          create: async ({ data }) => {
            if (databaseState.failTransactionCreate) {
              throw new Error('Transaction log write failed.');
            }

            const transaction = {
              id: `transaction-${data.idempotencyKey}`,
              ...data
            };
            databaseState.transactions.set(
              data.idempotencyKey,
              transaction
            );
            return transaction;
          }
        }
      });
    } catch (error) {
      databaseState.stock = previousStock;
      databaseState.transactions = previousTransactions;
      throw error;
    }
  },
  inventoryTransaction: {
    findUnique: async ({ where }) =>
      databaseState.transactions.get(where.idempotencyKey) ||
      null
  }
};

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (
    parent?.filename === repositoryPath &&
    request === '../../config/database'
  ) {
    return fakePrisma;
  }

  return originalLoad.call(this, request, parent, isMain);
};

const inventoryRepository = require(repositoryPath);
Module._load = originalLoad;

const resetDatabase = stock => {
  databaseState.stock = stock;
  databaseState.transactions = new Map();
  databaseState.failTransactionCreate = false;
};

const adjustment = {
  productVariantId: 'variant-1',
  idempotencyKey: 'adjustment-request-1',
  quantity: -3,
  note: 'Kiểm kê kho',
  createdBy: 'admin-1'
};

test('adjustment crossing below threshold returns variant details', async () => {
  resetDatabase(8);

  const result =
    await inventoryRepository.adjustmentStockTransaction(
      adjustment
    );

  assert.equal(databaseState.stock, 5);
  assert.equal(result.previousStockQuantity, 8);
  assert.equal(result.stockQuantity, 5);
  assert.equal(result.lowStockVariant.productName, 'Áo khoác');
  assert.equal(result.lowStockVariant.sku, 'JACKET-BLK-M');
  assert.equal(result.lowStockVariant.color, 'Đen');
  assert.equal(result.lowStockVariant.size, 'M');
  assert.equal(result.lowStockVariant.stockQuantity, 5);
  assert.equal(result.replayed, false);
});

test('replaying the same adjustment key does not update stock or recreate alert', async () => {
  resetDatabase(8);

  const first =
    await inventoryRepository.adjustmentStockTransaction(
      adjustment
    );
  const replay =
    await inventoryRepository.adjustmentStockTransaction(
      adjustment
    );

  assert.equal(databaseState.stock, 5);
  assert.equal(databaseState.transactions.size, 1);
  assert.equal(first.transaction.id, replay.transaction.id);
  assert.equal(replay.lowStockVariant, null);
  assert.equal(replay.replayed, true);
});

test('reusing an adjustment key with different values is rejected', async () => {
  resetDatabase(8);

  await inventoryRepository.adjustmentStockTransaction(
    adjustment
  );

  await assert.rejects(
    inventoryRepository.adjustmentStockTransaction({
      ...adjustment,
      quantity: -2
    }),
    /đã được sử dụng/
  );
  assert.equal(databaseState.stock, 5);
  assert.equal(databaseState.transactions.size, 1);
});

test('stock update rolls back if its inventory transaction cannot be written', async () => {
  resetDatabase(8);
  databaseState.failTransactionCreate = true;

  await assert.rejects(
    inventoryRepository.adjustmentStockTransaction(
      adjustment
    ),
    /Transaction log write failed/
  );
  assert.equal(databaseState.stock, 8);
  assert.equal(databaseState.transactions.size, 0);
});

const inventoryServicePath = path.resolve(
  __dirname,
  '../src/modules/inventory/inventory.service.js'
);
const serviceState = {
  committed: false,
  notificationCount: 0,
  auditCount: 0,
  repositoryResult: null,
  repositoryError: null
};

const inventoryRepositoryMock = {
  importStockTransaction: async () => {
    if (serviceState.repositoryError) {
      throw serviceState.repositoryError;
    }

    serviceState.committed = true;
    return serviceState.repositoryResult;
  },
  adjustmentStockTransaction: async () => {
    if (serviceState.repositoryError) {
      throw serviceState.repositoryError;
    }

    serviceState.committed = true;
    return serviceState.repositoryResult;
  }
};

const notificationServiceMock = {
  notifyLowStockVariant: async () => {
    assert.equal(serviceState.committed, true);
    serviceState.notificationCount += 1;
  }
};

const auditLogServiceMock = {
  createAuditLog: async () => {
    serviceState.auditCount += 1;
  }
};

const dependencies = {
  './inventory.repository': inventoryRepositoryMock,
  '../../utils/pagination': {},
  '../auditLog/auditLog.service': auditLogServiceMock,
  '../notification/notification.service': notificationServiceMock
};

const originalServiceLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (
    parent?.filename === inventoryServicePath &&
    Object.prototype.hasOwnProperty.call(dependencies, request)
  ) {
    return dependencies[request];
  }

  return originalServiceLoad.call(this, request, parent, isMain);
};

const inventoryService = require(inventoryServicePath);
Module._load = originalServiceLoad;

const resetService = () => {
  serviceState.committed = false;
  serviceState.notificationCount = 0;
  serviceState.auditCount = 0;
  serviceState.repositoryError = null;
  serviceState.repositoryResult = {
    transaction: { id: 'transaction-1' },
    previousStockQuantity: 8,
    stockQuantity: 5,
    lowStockVariant: {
      productId: 'product-1',
      variantId: 'variant-1'
    },
    replayed: false
  };
};

test('inventory service notifies only after a committed stock update', async () => {
  resetService();

  await inventoryService.adjustStock(
    {
      productVariantId: 'variant-1',
      idempotencyKey: 'adjustment-request-1',
      quantity: -3
    },
    'admin-1'
  );

  assert.equal(serviceState.notificationCount, 1);
  assert.equal(serviceState.auditCount, 1);
});

test('failed and replayed stock operations do not send duplicate alerts', async () => {
  resetService();
  serviceState.repositoryError = new Error('Transaction rolled back.');

  await assert.rejects(
    inventoryService.adjustStock(
      {
        productVariantId: 'variant-1',
        idempotencyKey: 'adjustment-request-1',
        quantity: -3
      },
      'admin-1'
    ),
    /Transaction rolled back/
  );
  assert.equal(serviceState.notificationCount, 0);
  assert.equal(serviceState.auditCount, 0);

  resetService();
  serviceState.repositoryResult.replayed = true;

  await inventoryService.adjustStock(
    {
      productVariantId: 'variant-1',
      idempotencyKey: 'adjustment-request-1',
      quantity: -3
    },
    'admin-1'
  );
  assert.equal(serviceState.notificationCount, 0);
  assert.equal(serviceState.auditCount, 0);
});
