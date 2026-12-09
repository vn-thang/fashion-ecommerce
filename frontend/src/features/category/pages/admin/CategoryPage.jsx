import Modal from '../../../../shared/components/Modal';
import Button from '../../../../shared/components/Button';

import CategoryHeader from '../../components/admin/CategoryHeader';
import CategoryStats from '../../components/admin/CategoryStats';
import CategoryTable from '../../components/admin/CategoryTable';
import CategoryForm from '../../components/admin/CategoryForm';

import { useCategory } from '../../hooks/useCategory';
import { useAuth } from '../../../auth/store/authContext';

const CategoryPage = () => {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('categories.create');
  const canUpdate = hasPermission('categories.update');
  const {
    loading,

    categories,
    pagination,

    open,
    editing,
    search,    

    form,
    setForm,

    openCreateModal,
    openEditModal,
    closeModal,

    handleCreate,
    handleUpdate,
    handleDeactivate,
    handleActivate,

    handlePageChange,
    handleSearchInput,   
    handleSearch
  } = useCategory();

  return (
    <>
      <div className="mx-auto max-w-[1600px] space-y-6 animate-fadeIn">

      <CategoryHeader
    onAdd={openCreateModal}
    canCreate={canCreate}
    search={search}
    onSearch={handleSearchInput}
    onSearchClick={handleSearch}
/>

       <CategoryStats
    pagination={pagination}
/>

      <CategoryTable
  loading={loading}
  categories={categories}
  pagination={pagination}
  onPageChange={handlePageChange}
  onEdit={openEditModal}
  onDeactivate={handleDeactivate}
  onActivate={handleActivate}
  canUpdate={canUpdate}
/>

      </div>

      <Modal
        isOpen={open}
        onClose={closeModal}
        title={
          editing
            ? 'Cập nhật danh mục sản phẩm'
            : 'Tạo danh mục mới'
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={closeModal}
            >
              Hủy bỏ
            </Button>

            <Button
              disabled={editing ? !canUpdate : !canCreate}
              title={
                editing
                  ? !canUpdate ? 'Bạn không có quyền cập nhật danh mục.' : undefined
                  : !canCreate ? 'Bạn không có quyền tạo danh mục.' : undefined
              }
              onClick={
                editing
                  ? handleUpdate
                  : handleCreate
              }
            >
              {editing
                ? 'Lưu thay đổi'
                : 'Xác nhận tạo'}
            </Button>
          </>
        }
      >
        <CategoryForm
          form={form}
          setForm={setForm}
          categories={categories}
          editingId={editing?.id}
        />
      </Modal>
    </>
  );
};

export default CategoryPage;