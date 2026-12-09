const assert = require('node:assert/strict');
const test = require('node:test');

const inventoryRepository =
  require('../src/modules/inventory/inventory.repository');
const auditLogService =
  require('../src/modules/auditLog/auditLog.service');
const inventoryService =
  require('../src/modules/inventory/inventory.service');
const inventoryValidation =
  require('../src/modules/inventory/inventory.validation');

const runValidation = (body) => {
  let nextCalled = false;
  let statusCode;
  let responseBody;

  inventoryValidation.validateExport(
    { body },
    {
      status(code) {
        statusCode = code;
        return this;
      },
      json(value) {
        responseBody = value;
        return this;
      }
    },
    () => {
      nextCalled = true;
    }
  );

  return { nextCalled, statusCode, responseBody };
};

test('export validation requires a positive whole quantity and a reason', () => {
  const valid = runValidation({
    productVariantId: 'variant-id',
    quantity: '3',
    note: 'Hàng lỗi',
    idempotencyKey: 'request-id'
  });
  assert.equal(valid.nextCalled, true);

  for (const quantity of ['0', '-1', '1.5']) {
    const invalid = runValidation({
      productVariantId: 'variant-id',
      quantity,
      note: 'Hàng lỗi',
      idempotencyKey: 'request-id'
    });

    assert.equal(invalid.nextCalled, false);
    assert.equal(invalid.statusCode, 400);
  }

  const missingReason = runValidation({
    productVariantId: 'variant-id',
    quantity: '1',
    note: '  ',
    idempotencyKey: 'request-id'
  });
  assert.equal(missingReason.nextCalled, false);
  assert.equal(missingReason.statusCode, 400);
});

test('export records an outbound quantity in the audit log', async () => {
  const originalExport =
    inventoryRepository.exportStockTransaction;
  const originalCreateAuditLog =
    auditLogService.createAuditLog;
  let transactionInput;
  let auditInput;

  inventoryRepository.exportStockTransaction =
    async input => {
      transactionInput = input;
      return {
        transaction: { id: 'transaction-id' },
        replayed: false,
        lowStockVariant: null,
        previousStockQuantity: 8,
        stockQuantity: 5
      };
    };
  auditLogService.createAuditLog = async input => {
    auditInput = input;
  };

  try {
    const transaction = await inventoryService.exportStock(
      {
        productVariantId: 'variant-id',
        quantity: 3,
        note: 'Xuất hàng lỗi',
        idempotencyKey: 'request-id'
      },
      'staff-id'
    );

    assert.deepEqual(transaction, { id: 'transaction-id' });
    assert.equal(transactionInput.quantity, 3);
    assert.equal(transactionInput.createdBy, 'staff-id');
    assert.equal(auditInput.action, 'EXPORT_STOCK');
    assert.equal(auditInput.newValues.quantity, -3);
    assert.equal(auditInput.oldValues.stockQuantity, 8);
    assert.equal(auditInput.newValues.stockQuantity, 5);
  } finally {
    inventoryRepository.exportStockTransaction = originalExport;
    auditLogService.createAuditLog = originalCreateAuditLog;
  }
});
