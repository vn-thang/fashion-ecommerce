import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Search, Trash2 } from 'lucide-react';

import Button from '../../../../shared/components/Button';
import { inventoryApi } from '../../api/inventoryApi';

const EMPTY_PAGINATION = {
  currentPage: 1,
  totalPages: 1,
  totalItems: 0,
  hasNextPage: false,
  hasPrevPage: false
};

const ExportVariantSelector = ({
  isOpen,
  selectedVariants,
  onSelectionChange
}) => {
  const [variantKeyword, setVariantKeyword] = useState('');
  const [appliedKeyword, setAppliedKeyword] = useState('');
  const [searchRevision, setSearchRevision] = useState(0);
  const [variantPage, setVariantPage] = useState(1);
  const [variants, setVariants] = useState([]);
  const [pagination, setPagination] = useState(EMPTY_PAGINATION);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;

    const loadVariants = async () => {
      setSearching(true);
      try {
        const response = await inventoryApi.getExportVariants({
          page: variantPage,
          limit: 25,
          ...(appliedKeyword && { keyword: appliedKeyword })
        });
        if (active) {
          setVariants(response.data || []);
          setPagination(response.pagination || {
            ...EMPTY_PAGINATION,
            currentPage: variantPage
          });
        }
      } catch (error) {
        if (active) {
          setVariants([]);
          toast.error(
            error.response?.data?.message ||
              'Không thể tải danh sách SKU trong kho.'
          );
        }
      } finally {
        if (active) setSearching(false);
      }
    };

    loadVariants();
    return () => {
      active = false;
    };
  }, [isOpen, variantPage, appliedKeyword, searchRevision]);

  const submitSearch = event => {
    event.preventDefault();
    setVariantPage(1);
    setAppliedKeyword(variantKeyword.trim());
    setSearchRevision(current => current + 1);
  };

  const clearSearch = () => {
    setVariantKeyword('');
    setVariantPage(1);
    setAppliedKeyword('');
    setSearchRevision(current => current + 1);
  };

  const availableVariantsOnPage = variants.filter(
    variant => variant.stockQuantity > 0
  );
  const allAvailableVariantsOnPageSelected =
    availableVariantsOnPage.length > 0 &&
    availableVariantsOnPage.every(variant =>
      selectedVariants.some(item => item.id === variant.id)
    );

  const toggleVariant = variant => {
    const isSelected = selectedVariants.some(item => item.id === variant.id);
    if (isSelected) {
      onSelectionChange(current =>
        current.filter(item => item.id !== variant.id)
      );
      return;
    }
    if (selectedVariants.length >= 500) {
      toast.error('Mỗi file xuất tối đa 500 SKU.');
      return;
    }
    if (variant.stockQuantity <= 0) {
      toast.error('SKU này hiện không còn tồn kho.');
      return;
    }
    onSelectionChange(current => [...current, variant]);
  };

  const toggleCurrentPage = () => {
    if (allAvailableVariantsOnPageSelected) {
      const currentPageIds = new Set(
        availableVariantsOnPage.map(variant => variant.id)
      );
      onSelectionChange(current =>
        current.filter(variant => !currentPageIds.has(variant.id))
      );
      return;
    }

    const selectedIds = new Set(selectedVariants.map(variant => variant.id));
    const additions = availableVariantsOnPage.filter(
      variant => !selectedIds.has(variant.id)
    );
    if (selectedVariants.length + additions.length > 500) {
      toast.error('Mỗi file xuất tối đa 500 SKU.');
      return;
    }
    onSelectionChange(current => [...current, ...additions]);
  };

  const removeSelectedVariant = variantId => {
    onSelectionChange(current =>
      current.filter(variant => variant.id !== variantId)
    );
  };

  return (
    <section className="space-y-3 rounded-xl border border-gray-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-800">
            Danh sách sản phẩm trong kho
          </h3>
          <p className="mt-1 text-xs text-gray-500">
            Tích chọn các SKU/biến thể cần xuất; một sản phẩm có thể có nhiều
            màu và size.
          </p>
        </div>
        <span className="text-xs font-medium text-indigo-700">
          Đã chọn {selectedVariants.length}/500 SKU
        </span>
      </div>

      <form className="flex flex-col gap-2 sm:flex-row" onSubmit={submitSearch}>
        <input
          type="search"
          value={variantKeyword}
          onChange={event => setVariantKeyword(event.target.value)}
          placeholder="Lọc theo tên, mã sản phẩm hoặc SKU (không bắt buộc)"
          className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
        />
        <Button
          type="submit"
          variant="outline"
          isLoading={searching}
          disabled={searching}
        >
          <Search size={15} />
          Lọc danh sách
        </Button>
        {appliedKeyword && (
          <Button
            type="button"
            variant="ghost"
            onClick={clearSearch}
          >
            Xóa lọc
          </Button>
        )}
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
        <span>
          {searching
            ? 'Đang tải danh sách...'
            : `${pagination.totalItems} SKU · Trang ${pagination.currentPage}/${pagination.totalPages}`}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={toggleCurrentPage}
          disabled={searching || availableVariantsOnPage.length === 0}
        >
          {allAvailableVariantsOnPageSelected
            ? 'Bỏ chọn trang này'
            : 'Chọn trang này'}
        </Button>
      </div>

      <div className="max-h-64 overflow-y-auto rounded-lg border border-gray-200">
        {searching ? (
          <p className="p-4 text-center text-sm text-gray-500">
            Đang tải danh sách sản phẩm...
          </p>
        ) : variants.length ? (
          variants.map(variant => {
            const selected = selectedVariants.some(
              item => item.id === variant.id
            );
            const outOfStock = variant.stockQuantity <= 0;
            return (
              <label
                key={variant.id}
                className={`flex items-start gap-3 border-b border-gray-100 p-3 last:border-b-0 ${
                  outOfStock
                    ? 'cursor-not-allowed bg-gray-50 opacity-60'
                    : 'cursor-pointer hover:bg-indigo-50/50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  disabled={outOfStock}
                  onChange={() => toggleVariant(variant)}
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-gray-800">
                    {variant.product?.name || 'Sản phẩm'}
                  </span>
                  <span className="block truncate text-xs text-gray-500">
                    {variant.product?.productCode
                      ? `${variant.product.productCode} · `
                      : ''}
                    {variant.sku}
                    {variant.color ? ` · ${variant.color}` : ''}
                    {variant.size ? ` · Size ${variant.size}` : ''}
                  </span>
                </span>
                <span className="shrink-0 text-right text-xs text-gray-600">
                  <span className="block">Tồn: {variant.stockQuantity}</span>
                  {outOfStock && (
                    <span className="text-rose-600">Hết hàng</span>
                  )}
                </span>
              </label>
            );
          })
        ) : (
          <p className="p-4 text-center text-sm text-gray-500">
            {appliedKeyword
              ? 'Không tìm thấy SKU phù hợp.'
              : 'Kho chưa có sản phẩm.'}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={searching || !pagination.hasPrevPage}
          onClick={() => setVariantPage(current => current - 1)}
        >
          Trang trước
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={searching || !pagination.hasNextPage}
          onClick={() => setVariantPage(current => current + 1)}
        >
          Trang sau
        </Button>
      </div>

      {selectedVariants.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-gray-700">
            Danh sách đã chọn
          </p>
          <div className="flex max-h-36 flex-col gap-2 overflow-y-auto">
            {selectedVariants.map(variant => (
              <div
                key={variant.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-indigo-50 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-gray-800">
                    {variant.product?.name} · {variant.sku}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {variant.color || 'Không màu'} · Size {variant.size || '—'} ·
                    {' '}Tồn {variant.stockQuantity}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeSelectedVariant(variant.id)}
                  aria-label={`Bỏ chọn ${variant.sku}`}
                  className="shrink-0 rounded p-1 text-gray-500 hover:bg-white hover:text-rose-600"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default ExportVariantSelector;
