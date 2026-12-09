import { useParams } from 'react-router-dom';

import FlashSaleVariantHeader from '../../components/admin/FlashSaleVariantHeader';
import FlashSaleVariantTable from '../../components/admin/FlashSaleVariantTable';
import FlashSaleVariantForm from '../../components/admin/FlashSaleVariantForm';
import AvailableVariantModal from '../../components/admin/AvailableVariantModal';

import { useFlashSaleVariantAdmin } from '../../hooks/useFlashSaleVariantAdmin';
import { useAuth } from '../../../auth/store/authContext';

const FlashSaleVariantPage = () => {
  const { flashSaleId } = useParams();
  const { hasPermission } = useAuth();

  const {
    loading,
    availableLoading,

    variants,

    groupedAvailableProducts,
    expandedProducts,
    toggleExpandedProduct,

    search,
    availableSearch,

    categories,
    brands,

    categoryId,
    brandId,

    currentPage,
    totalPages,
    totalItems,

    availablePage,
    availableTotalPages,

    selectedVariants,

    bulkPrice,
    bulkStock,
    setBulkPrice,
    setBulkStock,
    applyBulkValue,

    editingVariant,

    isAddModalOpen,
    isEditModalOpen,
    isEditable,

    handleSearch,
    handleAvailableSearch,
    handleCategoryChange,
    handleBrandChange,

    handlePageChange,
    handleAvailablePageChange,

    toggleSelect,
    toggleSelectProduct,
    toggleSelectAll,
    updateSelectedVariant,

    handleAddVariants,
    handleRemove,

    openAddModal,
    closeAddModal,

    openEditModal,
    closeEditModal,

    refresh
  } = useFlashSaleVariantAdmin(flashSaleId);
  const canUpdate = hasPermission('flash_sales.update') && isEditable;
  const canDelete = hasPermission('flash_sales.delete') && isEditable;

  return (
    <>
      <div className="space-y-6 max-w-[1600px] mx-auto animate-fadeIn">
        <FlashSaleVariantHeader
          totalCount={totalItems}
          search={search}
          onSearch={handleSearch}
          onAdd={openAddModal}
          canEdit={canUpdate}
        />

        {loading && variants.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm py-16 text-center text-gray-500">
            Đang tải dữ liệu...
          </div>
        ) : (
          <FlashSaleVariantTable
            variants={variants}
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
            onEdit={openEditModal}
            onDelete={handleRemove}
            canUpdate={canUpdate}
            canDelete={canDelete}
          />
        )}
      </div>

      <AvailableVariantModal
        isOpen={isAddModalOpen}
        onClose={closeAddModal}
        availableLoading={availableLoading}
        groupedAvailableProducts={groupedAvailableProducts}
        expandedProducts={expandedProducts}
        toggleExpandedProduct={toggleExpandedProduct}
        selectedVariants={selectedVariants}
        bulkPrice={bulkPrice}
        bulkStock={bulkStock}
        setBulkPrice={setBulkPrice}
        setBulkStock={setBulkStock}
        applyBulkValue={applyBulkValue}
        search={availableSearch}
        categoryId={categoryId}
        brandId={brandId}
        categories={categories}
        brands={brands}
        currentPage={availablePage}
        totalPages={availableTotalPages}
        onSearch={handleAvailableSearch}
        onCategoryChange={handleCategoryChange}
        onBrandChange={handleBrandChange}
        onPageChange={handleAvailablePageChange}
        onToggleSelect={toggleSelect}
        onToggleSelectProduct={toggleSelectProduct}
        onToggleSelectAll={toggleSelectAll}
        onUpdateSelected={updateSelectedVariant}
        onSubmit={handleAddVariants}
        canEdit={canUpdate}
      />

      <FlashSaleVariantForm
        isOpen={isEditModalOpen}
        onClose={closeEditModal}
        variant={editingVariant}
        canEdit={canUpdate}
        onSuccess={refresh}
      />
    </>
  );
};

export default FlashSaleVariantPage;