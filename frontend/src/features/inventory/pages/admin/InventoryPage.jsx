import { useState } from 'react';
import toast from 'react-hot-toast';

import InventoryHeader from '../../components/admin/InventoryHeader';
import InventoryFilter from '../../components/admin/InventoryFilter';
import InventoryTable from '../../components/admin/InventoryTable';
import InventoryAdjustmentModal from '../../components/admin/InventoryAdjustmentModal';
import InventoryDetailModal from '../../components/admin/InventoryDetailModal';
import InventoryExcelModal from '../../components/admin/InventoryExcelModal';

import { useInventory } from '../../hooks/useInventory';
import { useAuth } from '../../../auth/store/authContext';
import { inventoryApi } from '../../api/inventoryApi';

const downloadWorkbook = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const InventoryPage = () => {
  const { hasPermission } = useAuth();
  const [excelMode, setExcelMode] = useState(null);
  const {
    loading,
    saving,
    loadingVariants,

    transactions,
    variants,
    pagination,

    filters,
    form,
    variantKeyword,

    selectedTransaction,

    isAdjustmentOpen,
    isDetailOpen,

    setVariantKeyword,
    setIsDetailOpen,

    handleChange,
    handleFilterChange,

    fetchTransactionDetail,
    fetchTransactions,

    searchTransactions,
    changePage,

    adjustStock,

    openAdjustment,

    closeAdjustment
  } = useInventory();

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-gray-500">
        Đang tải dữ liệu...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fadeIn">

      <InventoryHeader
        onImport={() => setExcelMode('import')}
        onExport={() => setExcelMode('export')}
        onAdjustment={openAdjustment}
        onStockReport={async () => {
          try {
            const workbook = await inventoryApi.downloadStockReport();
            downloadWorkbook(workbook, 'fashionhub-ton-kho.xlsx');
          } catch (error) {
            toast.error(error.response?.data?.message || 'Không tải được báo cáo tồn kho.');
          }
        }}
        canImport={hasPermission('inventory.import')}
        canExport={hasPermission('inventory.export')}
        canAdjust={hasPermission('inventory.adjust')}
        canRead={hasPermission('inventory.read')}
      />

      <InventoryFilter
        filters={filters}
        handleChange={handleFilterChange}
        onSearch={searchTransactions}
      />

          <InventoryTable
        transactions={transactions}
        pagination={pagination}
        onPageChange={changePage}
        onViewDetail={fetchTransactionDetail}
      />

      <InventoryAdjustmentModal
        mode="adjustment"
        isOpen={isAdjustmentOpen}
        onClose={closeAdjustment}
        form={form}
        variants={variants}
        loadingVariants={loadingVariants}
        keyword={variantKeyword}
        onKeywordChange={setVariantKeyword}
        handleChange={handleChange}
        onSubmit={adjustStock}
        saving={saving}
      />

      <InventoryExcelModal
        key={excelMode || 'closed'}
        isOpen={excelMode !== null}
        mode={excelMode}
        onClose={() => setExcelMode(null)}
        onCommitted={() => fetchTransactions(filters, { showLoading: false })}
      />

      <InventoryDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        transaction={selectedTransaction}
      />

    </div>
  );
};

export default InventoryPage;