import { useState } from 'react';
import toast from 'react-hot-toast';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';

import Button from '../../../../shared/components/Button';
import Modal from '../../../../shared/components/Modal';
import { inventoryApi } from '../../api/inventoryApi';
import ExportVariantSelector from './ExportVariantSelector';
import InventoryExcelPreview from './InventoryExcelPreview';

const saveWorkbook = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const InventoryExcelModal = ({
  isOpen,
  mode,
  onClose,
  onCommitted
}) => {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedVariants, setSelectedVariants] = useState([]);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const isImport = mode === 'import';

  const downloadTemplate = async () => {
    if (!isImport && selectedVariants.length === 0) {
      toast.error('Hãy chọn ít nhất một SKU để tạo file xuất kho.');
      return;
    }
    setDownloadingTemplate(true);
    try {
      const workbook = await inventoryApi.downloadExcelTemplate(
        mode,
        selectedVariants.map(variant => variant.id)
      );
      saveWorkbook(
        workbook,
        isImport
          ? 'fashionhub-nhap-kho-mau.xlsx'
          : 'fashionhub-xuat-kho-da-chon.xlsx'
      );
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không tải được file mẫu.');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleFileChange = event => {
    setFile(event.target.files?.[0] || null);
    setPreview(null);
  };

  const handlePreview = async () => {
    if (!file) {
      toast.error('Vui lòng chọn file Excel .xlsx.');
      return;
    }
    setLoading(true);
    setPreview(null);
    try {
      const response = await inventoryApi.previewExcel(mode, file);
      setPreview(response.data);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không kiểm tra được file.');
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    if (!file || !preview?.previewTicket || !preview.canCommit) return;
    setSaving(true);
    try {
      const response = await inventoryApi.commitExcel(
        mode,
        file,
        preview.previewTicket
      );
      toast.success(
        isImport ? 'Nhập Excel thành công.' : 'Xuất Excel thành công.'
      );
      onCommitted(response.data);
      onClose();
    } catch (error) {
      if (error.response?.data?.data) {
        setPreview(error.response.data.data);
      }
      toast.error(
        error.response?.data?.message ||
          (isImport ? 'Không thể nhập kho từ Excel.' : 'Không thể xuất kho từ Excel.')
      );
    } finally {
      setSaving(false);
    }
  };

  const footer = (
    <>
      <Button variant="outline" onClick={onClose}>
        Đóng
      </Button>
      {preview?.canCommit && (
        <Button
          variant={isImport ? 'primary' : 'secondary'}
          onClick={handleCommit}
          isLoading={saving}
          disabled={saving}
        >
          Xác nhận {isImport ? 'nhập kho' : 'xuất kho'}
        </Button>
      )}
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isImport ? 'Nhập sản phẩm và tồn kho từ Excel' : 'Xuất kho theo file Excel'}
      size="2xl"
      footer={footer}
    >
      <div className="space-y-5">
        {!isImport && (
          <ExportVariantSelector
            isOpen={isOpen}
            selectedVariants={selectedVariants}
            onSelectionChange={setSelectedVariants}
          />
        )}

        <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 text-sm leading-6 text-indigo-950">
          {isImport ? (
            <>
              <p className="font-semibold">Mỗi dòng trong file là một SKU/biến thể.</p>
              <ul className="mt-2 list-inside list-disc text-xs text-indigo-900/90">
                <li>SKU có sẵn: chỉ cộng số lượng, không đổi giá hay thông tin sản phẩm.</li>
                <li>SKU mới: dùng mã sản phẩm để gom màu/size; có thể tạo sản phẩm mới.</li>
                <li>Sản phẩm mới được để ẩn; hãy thêm ảnh và kích hoạt trong Admin.</li>
                <li>Danh mục và thương hiệu phải được tạo sẵn trong Admin.</li>
                <li>Nếu có dòng lỗi, hệ thống không ghi bất kỳ dòng nào.</li>
              </ul>
            </>
          ) : (
            <>
              <p className="font-semibold">
                File mẫu có sẵn thông tin sản phẩm và tồn kho hiện tại.
              </p>
              <p className="mt-1 text-xs text-indigo-900/90">
                File chỉ chứa các SKU bạn đã chọn. Chỉ nhập số lượng xuất ở dòng
                cần xuất; dòng để trống sẽ được bỏ qua. Tối đa 500 SKU mỗi lần.
                SKU không tồn tại, thông tin sản phẩm không khớp, trùng dòng hoặc
                tồn không đủ sẽ chặn toàn bộ lô. Nếu giá/tồn đã thay đổi, bản xem
                trước sẽ hiển thị dữ liệu hiện tại.
              </p>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={downloadTemplate}
            isLoading={downloadingTemplate}
            disabled={downloadingTemplate || (!isImport && selectedVariants.length === 0)}
          >
            <Download size={15} />
            {isImport ? 'Tải file mẫu' : 'Tải file các mặt hàng đã chọn'}
          </Button>
          <span className="text-xs text-gray-500">
            Chỉ nhận định dạng .xlsx, tối đa 5 MB và 500 dòng.
          </span>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 px-4 py-8 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40">
          <FileSpreadsheet size={28} className="text-emerald-600" />
          <span className="mt-2 text-sm font-semibold text-gray-800">
            {file ? file.name : 'Chọn file Excel (.xlsx)'}
          </span>
          <span className="mt-1 text-xs text-gray-500">
            {file ? `${(file.size / 1024).toFixed(1)} KB` : 'Chọn file đã điền theo mẫu'}
          </span>
          <input
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={handleFileChange}
          />
        </label>

        <Button onClick={handlePreview} isLoading={loading} disabled={!file || loading}>
          <Upload size={15} />
          Kiểm tra và xem trước
        </Button>

        <InventoryExcelPreview preview={preview} isImport={isImport} />
      </div>
    </Modal>
  );
};

export default InventoryExcelModal;
