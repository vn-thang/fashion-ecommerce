import { AlertCircle, CheckCircle2 } from 'lucide-react';

const ACTION_LABELS = {
  'Cộng tồn SKU hiện có': 'Cộng tồn',
  'Tạo biến thể mới': 'Tạo biến thể',
  'Tạo sản phẩm và biến thể mới': 'Tạo sản phẩm'
};

const InventoryExcelPreview = ({ preview, isImport }) => {
  if (!preview) return null;

  const summary = preview.summary || {};

  return (
    <section className="space-y-3">
      <div
        className={`flex items-start gap-2 rounded-lg p-3 text-sm ${
          preview.canCommit
            ? 'bg-emerald-50 text-emerald-800'
            : 'bg-rose-50 text-rose-800'
        }`}
      >
        {preview.canCommit ? (
          <CheckCircle2 size={18} />
        ) : (
          <AlertCircle size={18} />
        )}
        <div>
          <p className="font-semibold">
            {preview.canCommit
              ? `${preview.totalRows} dòng hợp lệ, sẵn sàng xác nhận.`
              : `Có ${preview.rowErrors} dòng lỗi; chưa có dữ liệu nào được ghi.`}
          </p>
          <p className="mt-1 text-xs">
            {isImport
              ? `Cộng tồn: ${summary.addStock || 0} SKU · Tạo biến thể: ${
                  summary.createVariants || 0
                } · Tạo sản phẩm: ${summary.createProducts || 0}`
              : `Số SKU: ${summary.exportVariants || 0} · Tổng số lượng xuất: ${
                  summary.exportQuantity || 0
                }`}
          </p>
        </div>
      </div>

      <div className="max-h-[45vh] overflow-auto rounded-lg border border-gray-200">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="sticky top-0 bg-gray-100 text-gray-700">
            <tr>
              <th className="px-3 py-2">Dòng</th>
              <th className="px-3 py-2">Sản phẩm / SKU</th>
              <th className="px-3 py-2">Loại xử lý</th>
              <th className="px-3 py-2 text-right">SL</th>
              <th className="px-3 py-2 text-right">Tồn trước → sau</th>
              <th className="px-3 py-2">Kết quả</th>
            </tr>
          </thead>
          <tbody>
            {preview.rows.map(row => (
              <tr
                key={row.rowNumber}
                className="border-t border-gray-100 align-top"
              >
                <td className="px-3 py-2">{row.rowNumber || '—'}</td>
                <td className="px-3 py-2">
                  <div className="font-medium text-gray-800">
                    {row.productName || row.productCode || '—'}
                  </div>
                  <div className="text-gray-500">
                    {row.sku || '—'}
                    {row.color ? ` · ${row.color}` : ''}
                    {row.size ? ` · ${row.size}` : ''}
                  </div>
                </td>
                <td className="px-3 py-2">
                  {ACTION_LABELS[row.action] || row.action || '—'}
                </td>
                <td className="px-3 py-2 text-right">
                  {row.quantity ?? '—'}
                </td>
                <td className="px-3 py-2 text-right">
                  {row.balanceBefore === undefined
                    ? '—'
                    : `${row.balanceBefore} → ${row.balanceAfter}`}
                </td>
                <td className="max-w-[360px] px-3 py-2">
                  {row.errors?.map(error => (
                    <p key={error} className="text-rose-700">
                      {error}
                    </p>
                  ))}
                  {row.warnings?.map(warning => (
                    <p key={warning} className="text-amber-700">
                      {warning}
                    </p>
                  ))}
                  {!row.errors?.length && !row.warnings?.length && (
                    <span className="text-emerald-700">Hợp lệ</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export default InventoryExcelPreview;
