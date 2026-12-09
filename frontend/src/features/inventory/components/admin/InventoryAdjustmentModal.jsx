import Modal from '../../../../shared/components/Modal';
import Button from '../../../../shared/components/Button';
import Input from '../../../../shared/components/Input';

import VariantSelector from './VariantSelector';

const InventoryAdjustmentModal = ({
  mode = 'adjustment',
  isOpen,
  onClose,
  form,
  variants,
  loadingVariants,
  saving,
  keyword,
  onKeywordChange,
  handleChange,
  onSubmit
}) => {
  const isExport = mode === 'export';
  const footer = (
    <>
      <Button
        variant="outline"
        onClick={onClose}
      >
        Hủy
      </Button>

      <Button
        variant="secondary"
        onClick={onSubmit}
        isLoading={saving}
        disabled={
          saving ||
          !form.productVariantId ||
          !form.quantity ||
          !(form.note || '').trim() ||
          (isExport &&
            (!Number.isInteger(Number(form.quantity)) ||
              Number(form.quantity) <= 0))
        }
      >
        {isExport ? 'Xuất kho' : 'Điều chỉnh'}
      </Button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isExport ? 'Xuất kho' : 'Điều chỉnh tồn kho'}
      footer={footer}
      size="lg"
    >
      <div className="space-y-5">
        <VariantSelector
          value={form.productVariantId}
          keyword={keyword}
          variants={variants}
          loading={loadingVariants}
          onKeywordChange={onKeywordChange}
          onChange={value =>
            handleChange({
              target: {
                name: 'productVariantId',
                value
              }
            })
          }
        />

        <Input
          label={isExport ? 'Số lượng xuất' : 'Số lượng điều chỉnh'}
          type="number"
          name="quantity"
          value={form.quantity}
          onChange={handleChange}
          min={isExport ? 1 : undefined}
          placeholder={isExport ? 'Nhập số lượng xuất' : '-5 hoặc 10'}
          required
        />

        {!isExport && (
          <p className="text-xs text-gray-500">
            Giá trị dương (+) để tăng tồn kho, giá trị âm (-) để giảm tồn kho.
          </p>
        )}

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Ghi chú
          </label>

          <textarea
            name="note"
            rows={4}
            value={form.note}
            onChange={handleChange}
            placeholder={
              isExport
                ? 'Ví dụ: Hàng lỗi, chuyển kho...'
                : 'Ví dụ: Kiểm kê kho, hàng lỗi...'
            }
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-xs outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>
    </Modal>
  );
};

export default InventoryAdjustmentModal;