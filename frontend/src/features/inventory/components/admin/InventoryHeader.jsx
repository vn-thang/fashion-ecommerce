import Button from '../../../../shared/components/Button';

const InventoryHeader = ({
  onImport,
  onExport,
  onAdjustment,
  onStockReport,
  canImport,
  canExport,
  canAdjust,
  canRead
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <div>
        <h1 className="text-xl font-bold text-gray-800">
          Quản lý kho
        </h1>

        <p className="text-sm text-gray-500 mt-1">
          Nhập, xuất kho, điều chỉnh tồn kho và theo dõi lịch sử giao dịch.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          onClick={onStockReport}
          disabled={!canRead}
          title={
            canRead
              ? undefined
              : 'Bạn không có quyền xem tồn kho'
          }
        >
          Tải báo cáo Excel
        </Button>

        <Button
          variant="outline"
          onClick={onAdjustment}
          disabled={!canAdjust}
          title={
            canAdjust
              ? undefined
              : 'Bạn không có quyền điều chỉnh tồn kho'
          }
        >
          Điều chỉnh kho
        </Button>

        <Button
          variant="outline"
          onClick={onExport}
          disabled={!canExport}
          title={
            canExport
              ? undefined
              : 'Bạn không có quyền xuất kho'
          }
        >
          Xuất Excel
        </Button>

        <Button
          onClick={onImport}
          disabled={!canImport}
          title={canImport ? undefined : 'Bạn không có quyền nhập kho'}
        >
          Nhập Excel
        </Button>
      </div>
    </div>
  );
};

export default InventoryHeader;