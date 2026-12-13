import axiosInstance from '../../../shared/api/axios';

export const inventoryApi = {
  getTransactions: async params => {
    return await axiosInstance.get('/admin/inventory', {
      params
    });
  },

  getTransactionDetail: async id => {
    return await axiosInstance.get(`/admin/inventory/${id}`);
  },

  getVariants: async keyword => {
    return await axiosInstance.get('/admin/inventory/variants', {
      params: {
        keyword
      }
    });
  },

  getExportVariants: async params => {
    return axiosInstance.get('/admin/inventory/excel/export-variants', {
      params
    });
  },

  importStock: async data => {
    return await axiosInstance.post('/admin/inventory/import', data);
  },

  exportStock: async data => {
    return await axiosInstance.post('/admin/inventory/export', data);
  },

  adjustStock: async data => {
    return await axiosInstance.post('/admin/inventory/adjust', data);
  },

  downloadExcelTemplate: async (operation, variantIds = []) => {
    if (operation === 'import') {
      return axiosInstance.get('/admin/inventory/excel/import-template', {
        responseType: 'blob'
      });
    }

    return axiosInstance.post(
      '/admin/inventory/excel/export-template',
      { variantIds },
      { responseType: 'blob' }
    );
  },

  previewExcel: async (operation, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return axiosInstance.post(
      `/admin/inventory/excel/${operation}/preview`,
      formData
    );
  },

  commitExcel: async (operation, file, previewTicket) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('previewTicket', previewTicket);
    return axiosInstance.post(
      `/admin/inventory/excel/${operation}/commit`,
      formData
    );
  },

  downloadStockReport: async () => {
    return axiosInstance.get('/admin/inventory/excel/stock-report', {
      responseType: 'blob'
    });
  }
};