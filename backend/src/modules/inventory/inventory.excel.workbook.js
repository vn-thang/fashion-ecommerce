const ExcelJS = require('exceljs');
const prisma = require('../../config/database');
const { MAX_IMPORT_ROWS, MAX_REPORT_ROWS } = require('./inventory.excel.parser');

const IMPORT_COLUMNS = [
  { key: 'productCode', header: 'Mã sản phẩm', width: 18 },
  { key: 'productName', header: 'Tên sản phẩm', width: 32 },
  { key: 'categoryName', header: 'Danh mục', width: 22 },
  { key: 'brandName', header: 'Thương hiệu', width: 20 },
  { key: 'description', header: 'Mô tả', width: 36 },
  { key: 'sku', header: 'SKU', width: 22 },
  { key: 'color', header: 'Màu sắc', width: 16 },
  { key: 'size', header: 'Size', width: 12 },
  { key: 'price', header: 'Giá bán', width: 16 },
  { key: 'quantity', header: 'Số lượng nhập', width: 16 },
  { key: 'note', header: 'Ghi chú', width: 30 }
];
const EXPORT_COLUMNS = [
  { key: 'productCode', header: 'Mã sản phẩm', width: 18 },
  { key: 'productName', header: 'Tên sản phẩm', width: 32 },
  { key: 'categoryName', header: 'Danh mục', width: 22 },
  { key: 'brandName', header: 'Thương hiệu', width: 20 },
  { key: 'sku', header: 'SKU', width: 24 },
  { key: 'color', header: 'Màu sắc', width: 16 },
  { key: 'size', header: 'Size', width: 12 },
  { key: 'price', header: 'Giá bán', width: 16 },
  { key: 'stockQuantity', header: 'Tồn kho', width: 14 },
  { key: 'quantity', header: 'Số lượng xuất', width: 16 },
  { key: 'status', header: 'Trạng thái', width: 16 },
  { key: 'note', header: 'Ghi chú', width: 32 }
];
const REPORT_COLUMNS = [
  { key: 'productCode', header: 'Mã sản phẩm', width: 18 },
  { key: 'productName', header: 'Tên sản phẩm', width: 32 },
  { key: 'categoryName', header: 'Danh mục', width: 22 },
  { key: 'brandName', header: 'Thương hiệu', width: 20 },
  { key: 'sku', header: 'SKU', width: 22 },
  { key: 'color', header: 'Màu sắc', width: 16 },
  { key: 'size', header: 'Size', width: 12 },
  { key: 'price', header: 'Giá bán', width: 16 },
  { key: 'stockQuantity', header: 'Tồn kho', width: 14 },
  { key: 'status', header: 'Trạng thái', width: 16 }
];
const createSpreadsheet = async ({
  sheetName,
  columns,
  rows = [],
  instructions
}) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'FashionHub';
  workbook.created = new Date();
  const worksheet = workbook.addWorksheet(sheetName);
  worksheet.columns = columns.map(column => ({
    header: column.header,
    key: column.key,
    width: column.width
  }));
  worksheet.views = [{ state: 'frozen', ySplit: 1 }];
  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columns.length }
  };
  worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF334155' }
  };
  rows.forEach(row => worksheet.addRow(row));

  const guide = workbook.addWorksheet('Huong dan');
  guide.columns = [{ width: 110 }];
  guide.addRow(['Hướng dẫn sử dụng']);
  guide.getRow(1).font = { bold: true, size: 14 };
  instructions.forEach(instruction => guide.addRow([instruction]));
  return workbook.xlsx.writeBuffer();
};

const createImportTemplate = () =>
  createSpreadsheet({
    sheetName: 'Import',
    columns: IMPORT_COLUMNS,
    instructions: [
      'Mỗi dòng là một SKU/biến thể; các màu và size của một sản phẩm dùng chung Mã sản phẩm.',
      'SKU đã tồn tại: hệ thống chỉ cộng Số lượng nhập, không đổi giá hay thông tin sản phẩm.',
      'SKU mới của sản phẩm đã có: cần dùng đúng Mã sản phẩm đã lưu trong Admin.',
      'Sản phẩm mới: nhập Mã sản phẩm, Tên sản phẩm, Danh mục và Thương hiệu đã tồn tại, SKU, Giá bán và Số lượng nhập.',
      'Danh mục và thương hiệu không được tự tạo từ file. Hãy tạo chúng trong Admin trước.',
      `Tối đa ${MAX_IMPORT_ROWS} dòng. File có lỗi sẽ không ghi bất kỳ dòng nào.`,
      'Không sửa tên sheet Import hoặc tiêu đề cột. Giá và số lượng cần là ô số, không phải công thức.'
    ]
  });

const createExportTemplate = async ({ db = prisma, variantIds } = {}) => {
  if (
    !Array.isArray(variantIds) ||
    variantIds.length === 0 ||
    variantIds.length > MAX_IMPORT_ROWS
  ) {
    throw Object.assign(
      new Error(`Hãy chọn từ 1 đến ${MAX_IMPORT_ROWS} SKU để tạo file xuất kho.`),
      { statusCode: 400 }
    );
  }
  if (
    variantIds.some(
      id =>
        typeof id !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
    )
  ) {
    throw Object.assign(
      new Error('Danh sách biến thể được chọn không hợp lệ.'),
      { statusCode: 400 }
    );
  }
  const uniqueIds = [...new Set(variantIds)];
  if (uniqueIds.length !== variantIds.length) {
    throw Object.assign(
      new Error('Không thể chọn trùng một SKU trong danh sách xuất.'),
      { statusCode: 400 }
    );
  }

  const variants = await db.productVariant.findMany({
    where: { id: { in: uniqueIds } },
    include: {
      product: {
        include: {
          category: { select: { name: true } },
          brand: { select: { name: true } }
        }
      }
    },
    orderBy: [
      { product: { name: 'asc' } },
      { sku: 'asc' }
    ],
  });
  if (variants.length !== uniqueIds.length) {
    throw Object.assign(
      new Error('Một số SKU đã thay đổi hoặc không còn tồn tại. Hãy tìm chọn lại.'),
      { statusCode: 409 }
    );
  }
  const variantMap = new Map(variants.map(variant => [variant.id, variant]));
  const selectedVariants = uniqueIds.map(id => variantMap.get(id));
  const outOfStockVariant = selectedVariants.find(
    variant => variant.stockQuantity <= 0
  );
  if (outOfStockVariant) {
    throw Object.assign(
      new Error(`SKU ${outOfStockVariant.sku} hiện không còn tồn kho.`),
      { statusCode: 409 }
    );
  }

  const rows = selectedVariants.map(variant => ({
    productCode: variant.product.productCode || '',
    productName: variant.product.name,
    categoryName: variant.product.category.name,
    brandName: variant.product.brand.name,
    sku: variant.sku,
    color: variant.color || '',
    size: variant.size || '',
    price: Number(variant.price),
    stockQuantity: variant.stockQuantity,
    quantity: '',
    status: variant.status,
    note: ''
  }));
  return createSpreadsheet({
    sheetName: 'Import',
    columns: EXPORT_COLUMNS,
    rows,
    instructions: [
      'File chỉ chứa các SKU bạn đã chọn và thông tin tồn kho tại thời điểm tải.',
      'Nhập Số lượng xuất ở các dòng cần xuất. Dòng để trống số lượng sẽ được bỏ qua.',
      'Không sửa thông tin sản phẩm/SKU. Nếu tồn kho thay đổi, bản xem trước sẽ hiển thị số tồn hiện tại.',
      `Mỗi lần xuất tối đa ${MAX_IMPORT_ROWS} SKU. Không sửa tên sheet Import hoặc tiêu đề cột.`
    ]
  });
};
const createStockReport = async () => {
  const variants = await prisma.productVariant.findMany({
    include: {
      product: {
        include: {
          category: { select: { name: true } },
          brand: { select: { name: true } }
        }
      }
    },
    orderBy: [
      { product: { name: 'asc' } },
      { sku: 'asc' }
    ],
    take: MAX_REPORT_ROWS + 1
  });
  if (variants.length > MAX_REPORT_ROWS) {
    throw new Error(
      `Báo cáo vượt quá ${MAX_REPORT_ROWS} biến thể. Hãy lọc dữ liệu trước khi xuất.`
    );
  }
  const rows = variants.map(variant => ({
    productCode: variant.product.productCode || '',
    productName: variant.product.name,
    categoryName: variant.product.category.name,
    brandName: variant.product.brand.name,
    sku: variant.sku,
    color: variant.color || '',
    size: variant.size || '',
    price: Number(variant.price),
    stockQuantity: variant.stockQuantity,
    status: variant.status
  }));
  return createSpreadsheet({
    sheetName: 'TonKho',
    columns: REPORT_COLUMNS,
    rows,
    instructions: [
      'Đây là báo cáo tồn kho tại thời điểm xuất file. Tải báo cáo không làm thay đổi tồn kho.',
      `Báo cáo bao gồm tối đa ${MAX_REPORT_ROWS} biến thể.`
    ]
  });
};

module.exports = {
  createImportTemplate,
  createExportTemplate,
  createStockReport
};
