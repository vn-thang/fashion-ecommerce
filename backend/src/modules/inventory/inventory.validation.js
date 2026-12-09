const { INVENTORY_MESSAGES } = require('./inventory.constants');

const inventoryValidation = {
  validateImport(req, res, next) {
    const {
      productVariantId,
      quantity,
      idempotencyKey
    } = req.body;

    if (
      typeof idempotencyKey !== 'string' ||
      !idempotencyKey.trim() ||
      idempotencyKey.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message:
          INVENTORY_MESSAGES.IDEMPOTENCY_KEY_REQUIRED
      });
    }

    if (!productVariantId) {
      return res.status(400).json({
        success: false,
        message: 'Thiếu sản phẩm.'
      });
    }

    if (
      !quantity ||
      isNaN(quantity) ||
      Number(quantity) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          INVENTORY_MESSAGES.INVALID_QUANTITY
      });
    }

    next();
  },

  validateExport(req, res, next) {
    const {
      productVariantId,
      quantity,
      note,
      idempotencyKey
    } = req.body;

    if (
      typeof idempotencyKey !== 'string' ||
      !idempotencyKey.trim() ||
      idempotencyKey.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message:
          INVENTORY_MESSAGES.IDEMPOTENCY_KEY_REQUIRED
      });
    }

    if (!productVariantId) {
      return res.status(400).json({
        success: false,
        message: 'Thiếu sản phẩm.'
      });
    }

    if (!Number.isInteger(Number(quantity)) || Number(quantity) <= 0) {
      return res.status(400).json({
        success: false,
        message:
          INVENTORY_MESSAGES.INVALID_QUANTITY
      });
    }

    if (typeof note !== 'string' || !note.trim()) {
      return res.status(400).json({
        success: false,
        message:
          INVENTORY_MESSAGES.NOTE_REQUIRED
      });
    }

    next();
  },

  validateAdjustment(req, res, next) {
    const {
      productVariantId,
      quantity,
      note,
      idempotencyKey
    } = req.body;

    if (
      typeof idempotencyKey !== 'string' ||
      !idempotencyKey.trim() ||
      idempotencyKey.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message:
          INVENTORY_MESSAGES.IDEMPOTENCY_KEY_REQUIRED
      });
    }

    if (!productVariantId) {
      return res.status(400).json({
        success: false,
        message: 'Thiếu sản phẩm.'
      });
    }

    if (
      quantity === undefined ||
      quantity === null ||
      isNaN(quantity)
    ) {
      return res.status(400).json({
        success: false,
        message:
          INVENTORY_MESSAGES.INVALID_QUANTITY
      });
    }

    if (
      note === undefined ||
      note.trim() === ''
    ) {
      return res.status(400).json({
        success: false,
        message:
          INVENTORY_MESSAGES.NOTE_REQUIRED
      });
    }

    next();
  }
};

module.exports = inventoryValidation;