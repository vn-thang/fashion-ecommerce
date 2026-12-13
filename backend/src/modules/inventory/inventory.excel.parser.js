const ExcelJS = require('exceljs');

const MAX_IMPORT_ROWS = 500;
const MAX_REPORT_ROWS = 20000;
const MAX_INTEGER_VALUE = 2147483647;

const normalizeText = value =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

const normalizeCode = value => String(value || '').trim().toUpperCase();

const getCellValue = cell => {
  const value = cell.value;
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number') {
    return value;
  }
  return null;
};

const readSpreadsheet = async (buffer, operation) => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.getWorksheet('Import');
  const maxWorksheetRows =
    operation === 'export' ? MAX_REPORT_ROWS + 1 : MAX_IMPORT_ROWS + 1;

  if (!worksheet) {
    throw new Error('File Excel không có sheet Import theo mẫu.');
  }
  if (worksheet.actualRowCount > maxWorksheetRows) {
    throw new Error(
      `File không được có quá ${maxWorksheetRows - 1} dòng dữ liệu.`
    );
  }
  if (worksheet.rowCount > (operation === 'export' ? maxWorksheetRows : 10000)) {
    throw new Error('File có số dòng quá lớn; hãy xóa các dòng trống thừa.');
  }

  const headers = new Map();
  let duplicateHeader = false;
  worksheet.getRow(1).eachCell((cell, columnNumber) => {
    const header = normalizeText(getCellValue(cell)).replace(/[^a-z0-9]/g, '');
    if (header) {
      if (headers.has(header)) duplicateHeader = true;
      headers.set(header, columnNumber);
    }
  });
  if (duplicateHeader) {
    throw new Error('File có tiêu đề cột bị trùng.');
  }

  const requiredHeaders =
    operation === 'import'
      ? ['sku', 'soluongnhap']
      : ['sku', 'soluongxuat'];
  const missingHeaders = requiredHeaders.filter(
    header => !headers.has(header)
  );
  if (missingHeaders.length) {
    throw new Error(
      'Thiếu cột bắt buộc trong sheet Import. Hãy tải và dùng file mẫu.'
    );
  }

  const columnMap = {
    productCode: headers.get('masanpham'),
    productName: headers.get('tensanpham'),
    categoryName: headers.get('danhmuc'),
    brandName: headers.get('thuonghieu'),
    description: headers.get('mota'),
    sku: headers.get('sku'),
    color: headers.get('mausac'),
    size: headers.get('size'),
    price: headers.get('giaban'),
    stockQuantity:
      headers.get('tonkhohientai') || headers.get('tonkho'),
    status: headers.get('trangthai'),
    quantity: headers.get(
      operation === 'import' ? 'soluongnhap' : 'soluongxuat'
    ),
    note: headers.get('ghichu')
  };
  const rows = [];
  const errors = [];
  let maxRowsExceeded = false;

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const hasValues = row.values
      .slice(1)
      .some(value => value !== null && value !== undefined && value !== '');
    if (!hasValues) return;

    if (
      operation === 'export' &&
      getCellValue(row.getCell(columnMap.quantity)) === ''
    ) {
      return;
    }

    if (rows.length >= MAX_IMPORT_ROWS) {
      if (!maxRowsExceeded) {
        errors.push({
          rowNumber,
          message: `Mỗi file chỉ được có tối đa ${MAX_IMPORT_ROWS} dòng dữ liệu.`
        });
        maxRowsExceeded = true;
      }
      return;
    }

    const record = { rowNumber };
    for (const [key, columnNumber] of Object.entries(columnMap)) {
      if (!columnNumber) {
        record[key] = '';
        continue;
      }

      const value = getCellValue(row.getCell(columnNumber));
      if (value === null) {
        errors.push({
          rowNumber,
          message: `Ô "${key}" không được chứa công thức hoặc kiểu dữ liệu không hỗ trợ.`
        });
        record[key] = '';
      } else {
        record[key] = value;
      }
    }

    record.productCode = normalizeCode(record.productCode);
    record.sku = String(record.sku || '').trim();
    record.productName = String(record.productName || '').trim();
    record.categoryName = String(record.categoryName || '').trim();
    record.brandName = String(record.brandName || '').trim();
    record.description = String(record.description || '').trim();
    record.color = String(record.color || '').trim();
    record.size = String(record.size || '').trim();
    record.status = String(record.status || '').trim();
    record.note = String(record.note || '').trim();
    record.price =
      record.price === '' ? null : Number(record.price);
    record.stockQuantity =
      record.stockQuantity === '' ? null : Number(record.stockQuantity);
    record.quantity =
      record.quantity === '' ? NaN : Number(record.quantity);

    if (!record.sku) {
      errors.push({ rowNumber, message: 'Thiếu SKU.' });
    } else if (record.sku.length > 100) {
      errors.push({ rowNumber, message: 'SKU không được dài quá 100 ký tự.' });
    }
    if (
      !Number.isSafeInteger(record.quantity) ||
      record.quantity <= 0 ||
      record.quantity > MAX_INTEGER_VALUE
    ) {
      errors.push({
        rowNumber,
        message: 'Số lượng phải là số nguyên dương.'
      });
    }
    if (
      record.price !== null &&
      (!Number.isFinite(record.price) || record.price <= 0)
    ) {
      errors.push({
        rowNumber,
        message: 'Giá bán phải là số lớn hơn 0 hoặc để trống nếu SKU đã có.'
      });
    }
    if (
      record.stockQuantity !== null &&
      (!Number.isSafeInteger(record.stockQuantity) ||
        record.stockQuantity < 0 ||
        record.stockQuantity > MAX_INTEGER_VALUE)
    ) {
      errors.push({
        rowNumber,
        message: 'Tồn kho trong file phải là số nguyên không âm.'
      });
    }
    if (operation === 'import' && record.productCode.length > 100) {
      errors.push({
        rowNumber,
        message: 'Mã sản phẩm không được dài quá 100 ký tự.'
      });
    }
    if (record.color.length > 50 || record.size.length > 20) {
      errors.push({
        rowNumber,
        message: 'Màu sắc tối đa 50 ký tự và size tối đa 20 ký tự.'
      });
    }
    if (record.productName.length > 255) {
      errors.push({
        rowNumber,
        message: 'Tên sản phẩm không được dài quá 255 ký tự.'
      });
    }
    rows.push(record);
  });

  if (!rows.length && !errors.length) {
    errors.push({
      rowNumber: 0,
      message: 'File không có dòng dữ liệu.'
    });
  }

  return { rows, errors };
};

module.exports = {
  MAX_IMPORT_ROWS,
  MAX_REPORT_ROWS,
  MAX_INTEGER_VALUE,
  normalizeText,
  normalizeCode,
  getCellValue,
  readSpreadsheet
};
