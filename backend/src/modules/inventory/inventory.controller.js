const inventoryService = require('./inventory.service');
const { INVENTORY_MESSAGES } = require('./inventory.constants');
const inventoryExcelService = require('./inventory.excel.service');

const canCreateProducts = req =>
  (req.user?.permissions || []).includes('*') ||
  (req.user?.permissions || []).includes('products.create');

const sendWorkbook = (res, filename, buffer) =>
  res
    .status(200)
    .set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length
    })
    .send(Buffer.from(buffer));

const inventoryController = {
  importStock: async (req, res) => {
    try {
      const transaction = await inventoryService.importStock(
        req.body,
        req.user.userId
      );

      return res.status(201).json({
        success: true,
        message: INVENTORY_MESSAGES.IMPORT_SUCCESS,
        data: transaction
      });
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }
  },

  exportStock: async (req, res) => {
    try {
      const transaction = await inventoryService.exportStock(
        req.body,
        req.user.userId
      );

      return res.status(200).json({
        success: true,
        message: INVENTORY_MESSAGES.EXPORT_SUCCESS,
        data: transaction
      });
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }
  },

  adjustStock: async (req, res) => {
    try {
      const transaction = await inventoryService.adjustStock(
        req.body,
        req.user.userId
      );

      return res.status(200).json({
        success: true,
        message: INVENTORY_MESSAGES.ADJUST_SUCCESS,
        data: transaction
      });
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }
  },

  getTransactions: async (req, res) => {
    try {
      const result = await inventoryService.getTransactions(req.query);

      return res.status(200).json({
        success: true,
        message: 'Lấy lịch sử kho thành công.',
        data: result.transactions,
        pagination: result.pagination
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message
      });
    }
  },

  getTransactionDetail: async (req, res) => {
    try {
      const transaction =
        await inventoryService.getTransactionDetail(
          req.params.id
        );

      return res.status(200).json({
        success: true,
        data: transaction
      });
    } catch (error) {
      return res.status(404).json({
        success: false,
        message: error.message
      });
    }
  },

  getVariants: async (req, res) => {
    try {
      const variants =
        await inventoryService.getVariants(
          req.query.keyword
        );

      return res.status(200).json({
        success: true,
        data: variants
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message
      });
    }
  },

  getExportVariants: async (req, res) => {
    try {
      const result = await inventoryService.getExportVariants(req.query);
      return res.status(200).json({
        success: true,
        data: result.variants,
        pagination: result.pagination
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message
      });
    }
  },

  downloadImportTemplate: async (req, res) => {
    try {
      const buffer = await inventoryExcelService.createImportTemplate();
      return sendWorkbook(res, 'fashionhub-nhap-kho-mau.xlsx', buffer);
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message
      });
    }
  },

  downloadExportTemplate: async (req, res) => {
    try {
      const buffer = await inventoryExcelService.createExportTemplate({
        variantIds: req.body?.variantIds
      });
      return sendWorkbook(res, 'fashionhub-xuat-kho-da-chon.xlsx', buffer);
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message
      });
    }
  },

  previewExcelImport: async (req, res) => {
    try {
      const result = await inventoryExcelService.preview({
        buffer: req.file.buffer,
        operation: 'import',
        userId: req.user.userId,
        canCreateProducts: canCreateProducts(req)
      });
      return res.status(200).json({
        success: true,
        message: 'Đã kiểm tra file nhập kho.',
        data: result
      });
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }
  },

  commitExcelImport: async (req, res) => {
    try {
      const result = await inventoryExcelService.commit({
        buffer: req.file.buffer,
        operation: 'import',
        userId: req.user.userId,
        previewTicket: req.body.previewTicket,
        canCreateProducts: canCreateProducts(req)
      });
      return res.status(200).json({
        success: true,
        message: 'Nhập kho Excel thành công.',
        data: result
      });
    } catch (error) {
      if (error.preview) {
        return res.status(409).json({
          success: false,
          message: error.message,
          data: error.preview
        });
      }
      if (['P2002', 'P2034'].includes(error.code)) {
        return res.status(409).json({
          success: false,
          message:
            'Dữ liệu vừa thay đổi hoặc đã được xử lý. Hãy xem trước file lại trước khi xác nhận.'
        });
      }
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }
  },

  previewExcelExport: async (req, res) => {
    try {
      const result = await inventoryExcelService.preview({
        buffer: req.file.buffer,
        operation: 'export',
        userId: req.user.userId,
        canCreateProducts: false
      });
      return res.status(200).json({
        success: true,
        message: 'Đã kiểm tra file xuất kho.',
        data: result
      });
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }
  },

  commitExcelExport: async (req, res) => {
    try {
      const result = await inventoryExcelService.commit({
        buffer: req.file.buffer,
        operation: 'export',
        userId: req.user.userId,
        previewTicket: req.body.previewTicket,
        canCreateProducts: false
      });
      return res.status(200).json({
        success: true,
        message: 'Xuất kho Excel thành công.',
        data: result
      });
    } catch (error) {
      if (error.preview) {
        return res.status(409).json({
          success: false,
          message: error.message,
          data: error.preview
        });
      }
      if (['P2002', 'P2034'].includes(error.code)) {
        return res.status(409).json({
          success: false,
          message:
            'Dữ liệu vừa thay đổi hoặc đã được xử lý. Hãy xem trước file lại trước khi xác nhận.'
        });
      }
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }
  },

  downloadStockReport: async (req, res) => {
    try {
      const buffer = await inventoryExcelService.createStockReport();
      return sendWorkbook(res, 'fashionhub-ton-kho.xlsx', buffer);
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }
};

module.exports = inventoryController;