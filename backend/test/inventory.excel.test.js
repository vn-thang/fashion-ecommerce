const assert = require('node:assert/strict');
const test = require('node:test');
const ExcelJS = require('exceljs');

const inventoryExcelService =
  require('../src/modules/inventory/inventory.excel.service');
const inventoryRepository =
  require('../src/modules/inventory/inventory.repository');
const inventoryService =
  require('../src/modules/inventory/inventory.service');

const createVariant = ({
  id,
  sku,
  productCode,
  productName,
  color,
  size,
  price,
  stockQuantity
}) => ({
  id,
  sku,
  color,
  size,
  price,
  stockQuantity,
  status: 'ACTIVE',
  product: {
    productCode,
    name: productName,
    category: { name: 'Áo thun' },
    brand: { name: 'FashionHub' }
  }
});

const createDatabase = variants => ({
  productVariant: {
    findMany: async ({ where } = {}) => {
      if (where?.id?.in) {
        return variants.filter(variant => where.id.in.includes(variant.id));
      }
      if (where?.OR) {
        const skus = where.OR.map(condition => condition.sku.equals.toLowerCase());
        return variants.filter(variant => skus.includes(variant.sku.toLowerCase()));
      }
      return variants;
    }
  }
});

test('export selector returns a paginated inventory list without a search term', async () => {
  const originalFindVariants = inventoryRepository.findVariants;
  const originalCountVariants = inventoryRepository.countVariants;
  let listQuery;
  let countQuery;
  inventoryRepository.findVariants = async query => {
    listQuery = query;
    return [{ id: 'variant-26', sku: 'SKU-26' }];
  };
  inventoryRepository.countVariants = async query => {
    countQuery = query;
    return 51;
  };

  try {
    const result = await inventoryService.getExportVariants({
      page: '2',
      limit: '25'
    });

    assert.deepEqual(listQuery.where, {});
    assert.equal(listQuery.skip, 25);
    assert.equal(listQuery.take, 25);
    assert.deepEqual(countQuery, { where: {} });
    assert.equal(result.variants[0].sku, 'SKU-26');
    assert.deepEqual(result.pagination, {
      currentPage: 2,
      limit: 25,
      totalItems: 51,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true
    });
  } finally {
    inventoryRepository.findVariants = originalFindVariants;
    inventoryRepository.countVariants = originalCountVariants;
  }
});

test('export workbook contains only selected variants and ignores blank quantities', async () => {
  const variants = [
    createVariant({
      id: '00000000-0000-4000-8000-000000000001',
      sku: 'TEE-BLACK-M',
      productCode: 'TEE-001',
      productName: 'Áo thun basic',
      color: 'Đen',
      size: 'M',
      price: 250000,
      stockQuantity: 8
    }),
    createVariant({
      id: '00000000-0000-4000-8000-000000000002',
      sku: 'TEE-WHITE-L',
      productCode: 'TEE-001',
      productName: 'Áo thun basic',
      color: 'Trắng',
      size: 'L',
      price: 250000,
      stockQuantity: 4
    }),
    createVariant({
      id: '00000000-0000-4000-8000-000000000003',
      sku: 'TEE-RED-S',
      productCode: 'TEE-001',
      productName: 'Áo thun basic',
      color: 'Đỏ',
      size: 'S',
      price: 250000,
      stockQuantity: 5
    })
  ];
  const db = createDatabase(variants);
  const template = await inventoryExcelService.createExportTemplate({
    db,
    variantIds: [variants[0].id, variants[1].id]
  });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(template));

  const worksheet = workbook.getWorksheet('Import');
  assert.equal(worksheet.getCell('A1').value, 'Mã sản phẩm');
  assert.equal(worksheet.getCell('E1').value, 'SKU');
  assert.equal(worksheet.getCell('I1').value, 'Tồn kho');
  assert.equal(worksheet.getCell('J1').value, 'Số lượng xuất');
  assert.equal(worksheet.getCell('A2').value, 'TEE-001');
  assert.equal(worksheet.getCell('B2').value, 'Áo thun basic');
  assert.equal(worksheet.getCell('E2').value, 'TEE-BLACK-M');
  assert.equal(worksheet.getCell('I2').value, 8);
  assert.equal(worksheet.getCell('J2').value, '');
  assert.equal(worksheet.getCell('E3').value, 'TEE-WHITE-L');
  assert.equal(worksheet.actualRowCount, 3);

  worksheet.getCell('J2').value = 2;
  const uploadedWorkbook = Buffer.from(await workbook.xlsx.writeBuffer());
  const parsed = await inventoryExcelService.readSpreadsheet(
    uploadedWorkbook,
    'export'
  );

  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].sku, 'TEE-BLACK-M');
  assert.equal(parsed.rows[0].quantity, 2);

  const preview = await inventoryExcelService.buildExportPreview({
    db,
    parsed
  });
  assert.equal(preview.canCommit, true);
  assert.equal(preview.summary.exportVariants, 1);
  assert.equal(preview.rows[0].productName, 'Áo thun basic');
  assert.equal(preview.rows[0].categoryName, 'Áo thun');
  assert.equal(preview.rows[0].brandName, 'FashionHub');
  assert.equal(preview.rows[0].balanceBefore, 8);
  assert.equal(preview.rows[0].balanceAfter, 6);
});

test('export preview warns when stock changes since downloading the list', async () => {
  const variant = createVariant({
    id: '00000000-0000-4000-8000-000000000001',
    sku: 'TEE-BLACK-M',
    productCode: 'TEE-001',
    productName: 'Áo thun basic',
    color: 'Đen',
    size: 'M',
    price: 250000,
    stockQuantity: 8
  });
  const preview = await inventoryExcelService.buildExportPreview({
    db: createDatabase([variant]),
    parsed: {
      rows: [{
        rowNumber: 2,
        productCode: 'TEE-001',
        productName: 'Áo thun basic',
        categoryName: 'Áo thun',
        brandName: 'FashionHub',
        sku: 'TEE-BLACK-M',
        color: 'Đen',
        size: 'M',
        price: 250000,
        stockQuantity: 7,
        status: 'ACTIVE',
        quantity: 1,
        note: ''
      }],
      errors: []
    }
  });

  assert.equal(preview.canCommit, true);
  assert.match(preview.rows[0].warnings.join(' '), /Tồn kho đã thay đổi/);
  assert.equal(preview.rows[0].balanceBefore, 8);
  assert.equal(preview.rows[0].balanceAfter, 7);
});

test('export preview rejects product details that do not match the SKU', async () => {
  const variant = createVariant({
    id: '00000000-0000-4000-8000-000000000001',
    sku: 'TEE-BLACK-M',
    productCode: 'TEE-001',
    productName: 'Áo thun basic',
    color: 'Đen',
    size: 'M',
    price: 250000,
    stockQuantity: 8
  });
  const preview = await inventoryExcelService.buildExportPreview({
    db: createDatabase([variant]),
    parsed: {
      rows: [{
        rowNumber: 2,
        productCode: 'TEE-001',
        productName: 'Áo sơ mi',
        categoryName: 'Áo thun',
        brandName: 'FashionHub',
        sku: 'TEE-BLACK-M',
        color: 'Đen',
        size: 'M',
        price: 250000,
        stockQuantity: 8,
        status: 'ACTIVE',
        quantity: 1,
        note: ''
      }],
      errors: []
    }
  });

  assert.equal(preview.canCommit, false);
  assert.match(preview.rows[0].errors.join(' '), /Tên sản phẩm trong file không khớp/);
});
