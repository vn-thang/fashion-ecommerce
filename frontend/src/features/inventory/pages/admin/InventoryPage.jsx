import InventoryHeader from '../../components/admin/InventoryHeader';
import InventoryFilter from '../../components/admin/InventoryFilter';
import InventoryTable from '../../components/admin/InventoryTable';
import InventoryImportModal from '../../components/admin/InventoryImportModal';
import InventoryAdjustmentModal from '../../components/admin/InventoryAdjustmentModal';
import InventoryDetailModal from '../../components/admin/InventoryDetailModal';

import { useInventory } from '../../hooks/useInventory';
import { useAuth } from '../../../auth/store/authContext';

const InventoryPage = () => {
  const { hasPermission } = useAuth();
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

    isImportOpen,
    isExportOpen,
    isAdjustmentOpen,
    isDetailOpen,

    setVariantKeyword,
    setIsDetailOpen,

    handleChange,
    handleFilterChange,

    fetchTransactionDetail,

    searchTransactions,
    changePage,

    importStock,
    exportStock,
    adjustStock,

    openImport,
    openExport,
    openAdjustment,

    closeImport,
    closeExport,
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
        onImport={openImport}
        onExport={openExport}
        onAdjustment={openAdjustment}
        canImport={hasPermission('inventory.import')}
        canExport={hasPermission('inventory.export')}
        canAdjust={hasPermission('inventory.adjust')}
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

      <InventoryImportModal
        isOpen={isImportOpen}
        onClose={closeImport}
        form={form}
        variants={variants}
        loadingVariants={loadingVariants}
        keyword={variantKeyword}
        onKeywordChange={setVariantKeyword}
        handleChange={handleChange}
        onSubmit={importStock}
        saving={saving}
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

      <InventoryAdjustmentModal
        mode="export"
        isOpen={isExportOpen}
        onClose={closeExport}
        form={form}
        variants={variants}
        loadingVariants={loadingVariants}
        keyword={variantKeyword}
        onKeywordChange={setVariantKeyword}
        handleChange={handleChange}
        onSubmit={exportStock}
        saving={saving}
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