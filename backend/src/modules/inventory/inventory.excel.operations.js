const crypto = require('node:crypto');
const slugify = require('slugify');
const prisma = require('../../config/database');
const { INVENTORY_TYPE } = require('./inventory.constants');
const { isLowStockTransition } = require('../../constants/inventory.constant');
const { readSpreadsheet } = require('./inventory.excel.parser');
const { buildImportPreview, buildExportPreview } = require('./inventory.excel.preview');
const {
  createImportTemplate,
  createExportTemplate
} = require('./inventory.excel.workbook');

const TICKET_TTL_MS = 15 * 60 * 1000;

class SpreadsheetValidationError extends Error {
  constructor(message, preview) {
    super(message);
    this.name = 'SpreadsheetValidationError';
    this.preview = preview;
  }
}

const getSigningSecret = () => {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) {
    throw new Error('Thiếu cấu hình JWT_ACCESS_SECRET để xác thực file xem trước.');
  }
  return secret;
};

const signTicket = payload =>
  crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');

const createPreviewTicket = ({ buffer, operation, userId }) => {
  const payload = Buffer.from(
    JSON.stringify({
      operation,
      userId,
      fileHash: crypto.createHash('sha256').update(buffer).digest('hex'),
      expiresAt: Date.now() + TICKET_TTL_MS
    })
  ).toString('base64url');
  return `${payload}.${signTicket(payload)}`;
};

const verifyPreviewTicket = ({ ticket, buffer, operation, userId }) => {
  if (typeof ticket !== 'string') {
    throw new Error('Cần xem trước file trước khi xác nhận.');
  }
  const [payload, signature, extra] = ticket.split('.');
  if (!payload || !signature || extra) {
    throw new Error('Mã xem trước không hợp lệ.');
  }
  const expected = Buffer.from(signTicket(payload), 'base64url');
  const actual = Buffer.from(signature, 'base64url');
  if (
    expected.length !== actual.length ||
    !crypto.timingSafeEqual(expected, actual)
  ) {
    throw new Error('Mã xem trước không hợp lệ.');
  }
  const ticketData = JSON.parse(
    Buffer.from(payload, 'base64url').toString('utf8')
  );
  const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');
  if (
    ticketData.operation !== operation ||
    ticketData.userId !== userId ||
    ticketData.fileHash !== fileHash ||
    ticketData.expiresAt < Date.now()
  ) {
    throw new Error('File đã thay đổi hoặc bản xem trước đã hết hạn. Hãy xem trước lại.');
  }
};
const preview = async ({ buffer, operation, userId, canCreateProducts }) => {
  const parsed = await readSpreadsheet(buffer, operation);
  const data =
    operation === 'import'
      ? await buildImportPreview({
          db: prisma,
          parsed,
          canCreateProducts
        })
      : await buildExportPreview({ db: prisma, parsed });
  return {
    ...data,
    ...(data.canCommit && {
      previewTicket: createPreviewTicket({ buffer, operation, userId })
    })
  };
};

const createProductSlug = product => {
  const nameSlug =
    slugify(product.productName, { lower: true, strict: true })
      .slice(0, 130) || 'product';
  const codeSlug =
    slugify(product.productCode, { lower: true, strict: true })
      .slice(0, 80) || crypto.randomBytes(6).toString('hex');
  const codeHash = crypto
    .createHash('sha256')
    .update(product.productCode)
    .digest('hex')
    .slice(0, 8);
  return `${nameSlug}-${codeSlug}-${codeHash}`;
};

const commit = async ({
  buffer,
  operation,
  userId,
  previewTicket,
  canCreateProducts
}) => {
  verifyPreviewTicket({
    ticket: previewTicket,
    buffer,
    operation,
    userId
  });
  const parsed = await readSpreadsheet(buffer, operation);
  const batchId = crypto
    .createHash('sha256')
    .update(previewTicket)
    .digest('hex')
    .slice(0, 32);
  const notifications = [];
  let committedPreview;

  const result = await prisma.$transaction(
    async tx => {
      const idempotencyKeys = parsed.rows.map(
        row => `${batchId}:${row.rowNumber}`
      );
      const priorTransactions = await tx.inventoryTransaction.findMany({
        where: { idempotencyKey: { in: idempotencyKeys } }
      });
      if (priorTransactions.length) {
        const priorByKey = new Map(
          priorTransactions.map(transaction => [
            transaction.idempotencyKey,
            transaction
          ])
        );
        const replayMatches =
          priorTransactions.length === parsed.rows.length &&
          parsed.rows.every(row => {
            const transaction = priorByKey.get(
              `${batchId}:${row.rowNumber}`
            );
            const expectedQuantity =
              operation === 'import' ? row.quantity : -row.quantity;
            const expectedType =
              operation === 'import'
                ? INVENTORY_TYPE.IMPORT
                : INVENTORY_TYPE.EXPORT;
            return (
              transaction &&
              transaction.createdBy === userId &&
              transaction.quantity === expectedQuantity &&
              transaction.type === expectedType
            );
          });
        if (!replayMatches) {
          throw new Error(
            'Mã lô đã được sử dụng cho dữ liệu khác. Hãy tải lại file và xem trước.'
          );
        }
        return {
          batchId,
          operation,
          productCount: 0,
          transactionCount: priorTransactions.length,
          replayed: true,
          transactions: priorTransactions
        };
      }

      committedPreview =
        operation === 'import'
          ? await buildImportPreview({
              db: tx,
              parsed,
              canCreateProducts
            })
          : await buildExportPreview({ db: tx, parsed });

      if (!committedPreview.canCommit) {
        throw new SpreadsheetValidationError(
          'Dữ liệu kho đã thay đổi hoặc có lỗi. Không có dòng nào được ghi.',
          committedPreview
        );
      }

      const productByCode = new Map();
      const createdProducts = [];
      const importedTransactions = [];

      for (const row of parsed.rows) {
        let variant = await tx.productVariant.findFirst({
          where: {
            sku: { equals: row.sku, mode: 'insensitive' }
          }
        });

        if (operation === 'import' && !variant) {
          let product = row.productCode
            ? productByCode.get(row.productCode)
            : null;
          if (!product && row.productCode) {
            product = await tx.product.findFirst({
              where: {
                productCode: { equals: row.productCode, mode: 'insensitive' }
              }
            });
          }
          if (!product) {
            const category = await tx.category.findFirst({
              where: {
                name: { equals: row.categoryName, mode: 'insensitive' },
                status: 'ACTIVE'
              }
            });
            const brand = await tx.brand.findFirst({
              where: {
                name: { equals: row.brandName, mode: 'insensitive' },
                status: 'ACTIVE'
              }
            });
            if (!category || !brand) {
              throw new Error(
                'Danh mục hoặc thương hiệu vừa thay đổi. Hãy xem trước file lại.'
              );
            }
            product = await tx.product.create({
              data: {
                productCode: row.productCode,
                name: row.productName,
                slug: createProductSlug(row),
                categoryId: category.id,
                brandId: brand.id,
                description: row.description || null,
                thumbnailUrl: null,
                status: 'INACTIVE'
              }
            });
            productByCode.set(row.productCode, product);
            createdProducts.push(product);
          }

          variant = await tx.productVariant.create({
            data: {
              productId: product.id,
              sku: row.sku,
              color: row.color || null,
              size: row.size || null,
              price: row.price,
              stockQuantity: 0,
              status: 'ACTIVE'
            }
          });
        }

        if (!variant) {
          throw new Error(`Không thể xác định biến thể SKU ${row.sku}.`);
        }
        const signedQuantity =
          operation === 'import' ? row.quantity : -row.quantity;
        const previousStockQuantity = variant.stockQuantity;
        const updatedVariant = await tx.productVariant.update({
          where: { id: variant.id },
          data: {
            stockQuantity: { increment: signedQuantity }
          },
          include: {
            product: {
              select: { id: true, name: true }
            }
          }
        });
        if (updatedVariant.stockQuantity < 0) {
          throw new Error(
            `Tồn kho SKU ${row.sku} không đủ; toàn bộ lô đã bị hủy.`
          );
        }

        const type =
          operation === 'import'
            ? INVENTORY_TYPE.IMPORT
            : INVENTORY_TYPE.EXPORT;
        const note = [
          `Excel ${operation === 'import' ? 'import' : 'export'} batch ${batchId}`,
          row.note
        ]
          .filter(Boolean)
          .join(' - ');
        const transaction = await tx.inventoryTransaction.create({
          data: {
            productVariantId: variant.id,
            idempotencyKey: `${batchId}:${row.rowNumber}`,
            type,
            quantity: signedQuantity,
            balanceAfter: updatedVariant.stockQuantity,
            note,
            createdBy: userId
          }
        });
        await tx.auditLog.create({
          data: {
            userId,
            action: operation === 'import' ? 'IMPORT_STOCK' : 'EXPORT_STOCK',
            entityName: 'ProductVariant',
            entityId: variant.id,
            oldValues: {
              stockQuantity: previousStockQuantity
            },
            newValues: {
              stockQuantity: updatedVariant.stockQuantity,
              quantity: signedQuantity,
              batchId
            }
          }
        });
        importedTransactions.push(transaction);

        if (
          isLowStockTransition(
            previousStockQuantity,
            updatedVariant.stockQuantity
          )
        ) {
          notifications.push({
            productId: updatedVariant.productId,
            variantId: updatedVariant.id,
            productName: updatedVariant.product.name,
            sku: updatedVariant.sku,
            color: updatedVariant.color,
            size: updatedVariant.size,
            stockQuantity: updatedVariant.stockQuantity
          });
        }
      }

      for (const product of createdProducts) {
        await tx.auditLog.create({
          data: {
            userId,
            action: 'CREATE_FROM_INVENTORY_EXCEL',
            entityName: 'Product',
            entityId: product.id,
            newValues: {
              productCode: product.productCode,
              name: product.name,
              batchId
            }
          }
        });
      }

      return {
        batchId,
        operation,
        productCount: createdProducts.length,
        transactionCount: importedTransactions.length,
        transactions: importedTransactions
      };
    },
    { isolationLevel: 'Serializable', timeout: 30000 }
  );

  for (const variant of notifications) {
    try {
      const notificationService = require('../notification/notification.service');
      await notificationService.notifyLowStockVariant(variant);
    } catch (error) {
      console.error('Low-stock notification failed:', error.message);
    }
  }

  return result;
};

module.exports = {
  SpreadsheetValidationError,
  createPreviewTicket,
  verifyPreviewTicket,
  preview,
  commit
};
