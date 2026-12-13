import Input from '../../../../shared/components/Input';
import ImageUpload from '../../../../shared/components/ImageUpload';
import { Plus, Trash2 } from 'lucide-react';

const COMMON_SIZE_LABELS = [
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  'XS',
  'XXS',
  'XXXL',
  'ONE SIZE'
];

const createSizeRow = size => ({
  size,
  minWeightKg: '',
  maxWeightKg: '',
  minHeightCm: '',
  maxHeightCm: ''
});

const ProductForm = ({ form, setForm, categories = [], brands = [], isEditing }) => {
  const sizeRows = Array.isArray(form.sizeChart) ? form.sizeChart : [];

  const updateSizeRow = (index, key, value) => {
    setForm(current => ({
      ...current,
      sizeChart: current.sizeChart.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row
      )
    }));
  };

  const addSizeRow = () => {
    const nextSize =
      COMMON_SIZE_LABELS.find(
        size =>
          !sizeRows.some(
            row => row.size.trim().toUpperCase() === size
          )
      ) || '';

    setForm(current => ({
      ...current,
      sizeChart: [...current.sizeChart, createSizeRow(nextSize)]
    }));
  };

  const removeSizeRow = index => {
    setForm(current => ({
      ...current,
      sizeChart: current.sizeChart.filter(
        (_, rowIndex) => rowIndex !== index
      )
    }));
  };

  return (
    <div className="space-y-5 py-2">
      <Input
        id="product-code"
        label="Mã sản phẩm (dùng khi nhập Excel)"
        placeholder="Ví dụ: AO001"
        maxLength={100}
        value={form.productCode || ''}
        onChange={event =>
          setForm({ ...form, productCode: event.target.value })
        }
      />
      <p className="-mt-3 text-[11px] leading-4 text-gray-500">
        Dùng cùng một mã để gom các màu và size của một sản phẩm khi nhập kho bằng Excel.
      </p>

      <Input
        id="product-name"
        label="Tên sản phẩm"
        placeholder="Nhập tên sản phẩm..."
        required={true}
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
      />

      <div className="grid grid-cols-2 gap-4">
         <div className="w-full text-left space-y-1.5">
           <label className="block text-xs font-semibold text-gray-700">Danh mục <span className="text-red-500">*</span></label>
           <select
            className="w-full text-xs transition-all duration-200 outline-none px-4 py-2.5 bg-white border border-gray-300 rounded-lg text-gray-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 shadow-sm"
            value={form.categoryId}
            onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
          >
            <option value="">-- Chọn danh mục --</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
        </div>

        <div className="w-full text-left space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700">Thương hiệu <span className="text-red-500">*</span></label>
          <select
            className="w-full text-xs transition-all duration-200 outline-none px-4 py-2.5 bg-white border border-gray-300 rounded-lg text-gray-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 shadow-sm"
            value={form.brandId}
            onChange={(e) => setForm({ ...form, brandId: e.target.value })}
          >
             <option value="">-- Chọn thương hiệu --</option>
             {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>{brand.name}</option>
            ))}
          </select>
        </div>
      </div>

      <section className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
        <div className="mb-2">
          <p className="text-xs font-semibold text-indigo-900">
            Bảng size cho AI tư vấn
          </p>
          <p className="mt-1 text-[11px] leading-5 text-indigo-800/80">
            Thêm khoảng cân nặng hoặc chiều cao theo thông tin từ nhà cung cấp.
            Phần này không bắt buộc.
          </p>
        </div>
        {sizeRows.length === 0 ? (
          <button
            type="button"
            onClick={addSizeRow}
            className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50"
          >
            <Plus size={15} />
            Thêm bảng size
          </button>
        ) : (
          <>
            <datalist id="product-size-options">
              {COMMON_SIZE_LABELS.map(size => (
                <option key={size} value={size} />
              ))}
            </datalist>
            <div className="space-y-3">
              {sizeRows.map((row, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-indigo-100 bg-white p-3"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-gray-600">
                      Size {index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeSizeRow(index)}
                      aria-label={`Xóa dòng size ${index + 1}`}
                      className="rounded-md p-1.5 text-gray-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-[10px] font-medium text-gray-600 sm:col-span-2">
                      Size
                      <input
                        type="text"
                        list="product-size-options"
                        value={row.size}
                        onChange={event =>
                          updateSizeRow(index, 'size', event.target.value)
                        }
                        placeholder="VD: S, M, 38"
                        className="mt-1 w-full rounded-md border border-gray-200 px-2.5 py-2 text-xs text-gray-800 outline-none focus:border-indigo-400"
                      />
                    </label>

                    <fieldset>
                      <legend className="mb-1 text-[10px] font-medium text-gray-600">
                        Cân nặng (kg)
                      </legend>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          min="1"
                          max="300"
                          step="0.1"
                          value={row.minWeightKg}
                          onChange={event =>
                            updateSizeRow(
                              index,
                              'minWeightKg',
                              event.target.value
                            )
                          }
                          aria-label={`Cân nặng tối thiểu của size ${row.size || index + 1}`}
                          placeholder="Từ"
                          className="min-w-0 rounded-md border border-gray-200 px-2 py-2 text-xs outline-none focus:border-indigo-400"
                        />
                        <input
                          type="number"
                          min="1"
                          max="300"
                          step="0.1"
                          value={row.maxWeightKg}
                          onChange={event =>
                            updateSizeRow(
                              index,
                              'maxWeightKg',
                              event.target.value
                            )
                          }
                          aria-label={`Cân nặng tối đa của size ${row.size || index + 1}`}
                          placeholder="Đến"
                          className="min-w-0 rounded-md border border-gray-200 px-2 py-2 text-xs outline-none focus:border-indigo-400"
                        />
                      </div>
                    </fieldset>

                    <fieldset>
                      <legend className="mb-1 text-[10px] font-medium text-gray-600">
                        Chiều cao (cm)
                      </legend>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          min="30"
                          max="250"
                          step="1"
                          value={row.minHeightCm}
                          onChange={event =>
                            updateSizeRow(
                              index,
                              'minHeightCm',
                              event.target.value
                            )
                          }
                          aria-label={`Chiều cao tối thiểu của size ${row.size || index + 1}`}
                          placeholder="Từ"
                          className="min-w-0 rounded-md border border-gray-200 px-2 py-2 text-xs outline-none focus:border-indigo-400"
                        />
                        <input
                          type="number"
                          min="30"
                          max="250"
                          step="1"
                          value={row.maxHeightCm}
                          onChange={event =>
                            updateSizeRow(
                              index,
                              'maxHeightCm',
                              event.target.value
                            )
                          }
                          aria-label={`Chiều cao tối đa của size ${row.size || index + 1}`}
                          placeholder="Đến"
                          className="min-w-0 rounded-md border border-gray-200 px-2 py-2 text-xs outline-none focus:border-indigo-400"
                        />
                      </div>
                    </fieldset>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={addSizeRow}
              disabled={sizeRows.length >= 10}
              className="mt-3 inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={15} />
              Thêm size
            </button>
            <p className="mt-2 text-[10px] leading-4 text-gray-500">
              Mỗi size cần có khoảng cân nặng hoặc chiều cao. Nhập đủ cả giá trị
              “Từ” và “Đến”; bỏ trống nếu nhà cung cấp không có thông số đó.
            </p>
          </>
        )}
      </section>

    <div>
  <label
    htmlFor="product-desc"
    className="mb-1.5 block text-xs font-medium text-gray-700"
  >
    Mô tả sản phẩm
  </label>

  <textarea
    id="product-desc"
    placeholder="Nhập mô tả sản phẩm..."
    value={form.description}
    onChange={(e) =>
      setForm({
        ...form,
        description: e.target.value
      })
    }
    rows={12}
    className="w-full resize-y rounded-lg border border-gray-300 px-4 py-3 text-xs text-gray-700 outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
  />
</div>

           <div className="grid grid-cols-2 gap-4">
        
         <div className="w-full text-left space-y-1.5">
           <label className="block text-xs font-semibold text-gray-700">Trạng thái</label>
           <select
            className="w-full text-xs transition-all duration-200 outline-none px-4 py-2.5 bg-white border border-gray-300 rounded-lg text-gray-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 shadow-sm"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="ACTIVE">Hoạt động (Hiển thị)</option>
            <option value="INACTIVE">Đã ẩn (Nháp)</option>
          </select>
        </div>
        <ImageUpload
          label="Ảnh đại diện"
          required={!isEditing}
          initialImage={form.thumbnailPreview || ''} 
          onChange={(file) => 
            { console.log("FILE_SELECTED:", file);
            setForm({ ...form, thumbnail: file })}}
        />
      </div>
    </div>
  );
};

export default ProductForm;