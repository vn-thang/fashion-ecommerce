const {
  MAX_IMPORT_ROWS,
  MAX_INTEGER_VALUE,
  normalizeText,
  normalizeCode
} = require('./inventory.excel.parser');

const queryByInsensitiveValues = async (
  delegate,
  field,
  values,
  include
) => {
  if (!values.length) return [];
  return delegate.findMany({
    where: {
      OR: values.map(value => ({
        [field]: { equals: value, mode: 'insensitive' }
      }))
    },
    ...(include && { include })
  });
};

const addRowError = (row, message) => {
  row.errors.push(message);
};

const buildImportPreview = async ({
  db,
  parsed,
  canCreateProducts
}) => {
  const { rows, errors: parseErrors } = parsed;
  const resultRows = rows.map(row => ({
    rowNumber: row.rowNumber,
    productCode: row.productCode,
    productName: row.productName,
    sku: row.sku,
    color: row.color,
    size: row.size,
    quantity: row.quantity,
    action: '',
    status: 'ready',
    errors: [],
    warnings: []
  }));
  const byLine = new Map(
    resultRows.map(row => [row.rowNumber, row])
  );
  parseErrors.forEach(error => {
    const target = byLine.get(error.rowNumber);
    if (target) {
      addRowError(target, error.message);
    } else {
      resultRows.push({
        rowNumber: error.rowNumber,
        action: '',
        status: 'error',
        errors: [error.message],
        warnings: []
      });
    }
  });

  const validSkuRows = rows.filter(row => row.sku);
  const skuCounts = new Map();
  validSkuRows.forEach(row => {
    const key = normalizeText(row.sku);
    skuCounts.set(key, (skuCounts.get(key) || 0) + 1);
  });
  validSkuRows.forEach(row => {
    if (skuCounts.get(normalizeText(row.sku)) > 1) {
      addRowError(
        byLine.get(row.rowNumber),
        `SKU "${row.sku}" xuất hiện nhiều lần trong file.`
      );
    }
  });

  const productGroups = new Map();
  rows.forEach(row => {
    if (!row.productCode) return;
    const group = productGroups.get(row.productCode) || [];
    group.push(row);
    productGroups.set(row.productCode, group);
  });
  productGroups.forEach(group => {
    const productFields = [
      ['productName', 'Tên sản phẩm'],
      ['categoryName', 'Danh mục'],
      ['brandName', 'Thương hiệu'],
      ['description', 'Mô tả']
    ];
    productFields.forEach(([field, label]) => {
      const provided = group.filter(row => row[field]);
      const referenceValue = provided[0]?.[field] || '';
      provided.slice(1).forEach(row => {
        if (normalizeText(row[field]) !== normalizeText(referenceValue)) {
          addRowError(
            byLine.get(row.rowNumber),
            `${label} không đồng nhất giữa các dòng cùng mã sản phẩm.`
          );
        }
      });
      if (referenceValue) {
        group.forEach(row => {
          if (!row[field]) row[field] = referenceValue;
        });
      }
    });
  });
  rows.forEach(row => {
    const previewRow = byLine.get(row.rowNumber);
    previewRow.productName = row.productName;
    previewRow.productCode = row.productCode;
  });

  const uniqueCodes = [
    ...new Set(rows.map(row => row.productCode).filter(Boolean))
  ];
  const uniqueSkus = [
    ...new Set(rows.map(row => row.sku).filter(Boolean))
  ];
  const variants = await queryByInsensitiveValues(
    db.productVariant,
    'sku',
    uniqueSkus,
    {
      product: {
        include: {
          category: true,
          brand: true
        }
      }
    }
  );
  const products = await queryByInsensitiveValues(
    db.product,
    'productCode',
    uniqueCodes
  );
  const categories = await queryByInsensitiveValues(
    db.category,
    'name',
    [...new Set(rows.map(row => row.categoryName).filter(Boolean))]
  );
  const brands = await queryByInsensitiveValues(
    db.brand,
    'name',
    [...new Set(rows.map(row => row.brandName).filter(Boolean))]
  );
  const variantMap = new Map();
  variants.forEach(variant => {
    const key = normalizeText(variant.sku);
    const matches = variantMap.get(key) || [];
    matches.push(variant);
    variantMap.set(key, matches);
  });
  const productMap = new Map();
  products.forEach(product => {
    const key = normalizeCode(product.productCode);
    const matches = productMap.get(key) || [];
    matches.push(product);
    productMap.set(key, matches);
  });
  const categoryMap = new Map();
  categories.forEach(category => {
    const key = normalizeText(category.name);
    const matches = categoryMap.get(key) || [];
    matches.push(category);
    categoryMap.set(key, matches);
  });
  const brandMap = new Map();
  brands.forEach(brand => {
    const key = normalizeText(brand.name);
    const matches = brandMap.get(key) || [];
    matches.push(brand);
    brandMap.set(key, matches);
  });

  for (const row of rows) {
    const previewRow = byLine.get(row.rowNumber);
    const skuMatches = variantMap.get(normalizeText(row.sku)) || [];
    const codeMatches = row.productCode
      ? productMap.get(row.productCode) || []
      : [];

    if (skuMatches.length > 1) {
      addRowError(previewRow, 'SKU trùng không phân biệt chữ hoa/thường trong hệ thống.');
      continue;
    }
    if (codeMatches.length > 1) {
      addRowError(previewRow, 'Mã sản phẩm không duy nhất trong hệ thống.');
      continue;
    }

    const existingVariant = skuMatches[0];
    const productForCode = codeMatches[0];
    if (existingVariant) {
      const product = existingVariant.product;
      if (
        row.productCode &&
        normalizeCode(product.productCode) !== row.productCode
      ) {
        addRowError(
          previewRow,
          product.productCode
            ? `SKU thuộc sản phẩm có mã "${product.productCode}", không khớp mã trong file.`
            : 'Sản phẩm đã có SKU này nhưng chưa được gán mã sản phẩm. Hãy cập nhật mã trong Admin hoặc bỏ cột mã cho sản phẩm cũ.'
        );
      }
      if (
        productForCode &&
        productForCode.id !== product.id
      ) {
        addRowError(
          previewRow,
          'SKU này đang thuộc một sản phẩm khác với mã sản phẩm trong file.'
        );
      }
      if (
        row.productName &&
        normalizeText(row.productName) !== normalizeText(product.name)
      ) {
        addRowError(previewRow, 'Tên sản phẩm không khớp với SKU hiện có.');
      }
      if (
        row.categoryName &&
        normalizeText(row.categoryName) !== normalizeText(product.category.name)
      ) {
        addRowError(previewRow, 'Danh mục không khớp với SKU hiện có.');
      }
      if (
        row.brandName &&
        normalizeText(row.brandName) !== normalizeText(product.brand.name)
      ) {
        addRowError(previewRow, 'Thương hiệu không khớp với SKU hiện có.');
      }
      if (
        row.color &&
        normalizeText(row.color) !== normalizeText(existingVariant.color)
      ) {
        addRowError(previewRow, 'Màu sắc không khớp với SKU hiện có.');
      }
      if (
        row.size &&
        normalizeText(row.size) !== normalizeText(existingVariant.size)
      ) {
        addRowError(previewRow, 'Size không khớp với SKU hiện có.');
      }
      if (
        row.price !== null &&
        Number.isFinite(row.price) &&
        Number(existingVariant.price) !== row.price
      ) {
        previewRow.warnings.push(
          'Giá trong file khác giá hiện tại; hệ thống chỉ cộng tồn và giữ nguyên giá.'
        );
      }
      previewRow.action = 'Cộng tồn SKU hiện có';
      previewRow.productName = product.name;
      previewRow.productCode = product.productCode || row.productCode;
      previewRow.balanceBefore = existingVariant.stockQuantity;
      previewRow.balanceAfter =
        existingVariant.stockQuantity + row.quantity;
      if (previewRow.balanceAfter > MAX_INTEGER_VALUE) {
        addRowError(previewRow, 'Tồn sau nhập vượt giới hạn số lượng của hệ thống.');
      }
      continue;
    }

    if (!row.productCode) {
      addRowError(
        previewRow,
        'SKU mới cần có mã sản phẩm để tạo hoặc gắn đúng sản phẩm.'
      );
      continue;
    }
    if (!canCreateProducts) {
      addRowError(
        previewRow,
        'Bạn cần quyền tạo sản phẩm để thêm sản phẩm hoặc biến thể mới.'
      );
    }

    if (productForCode) {
      if (
        row.productName &&
        normalizeText(row.productName) !== normalizeText(productForCode.name)
      ) {
        addRowError(previewRow, 'Tên sản phẩm không khớp mã sản phẩm hiện có.');
      }
      if (row.categoryName) {
        const categoryMatches =
          categoryMap.get(normalizeText(row.categoryName)) || [];
        const category = categoryMatches[0];
        if (
          categoryMatches.length !== 1 ||
          !category ||
          category.id !== productForCode.categoryId
        ) {
          addRowError(previewRow, 'Danh mục không khớp mã sản phẩm hiện có.');
        }
      }
      if (row.brandName) {
        const brandMatches = brandMap.get(normalizeText(row.brandName)) || [];
        const brand = brandMatches[0];
        if (
          brandMatches.length !== 1 ||
          !brand ||
          brand.id !== productForCode.brandId
        ) {
          addRowError(previewRow, 'Thương hiệu không khớp mã sản phẩm hiện có.');
        }
      }
      if (row.price === null || !Number.isFinite(row.price) || row.price <= 0) {
        addRowError(previewRow, 'Biến thể mới cần có giá bán lớn hơn 0.');
      }
      previewRow.action = 'Tạo biến thể mới';
      previewRow.productName = productForCode.name;
      previewRow.balanceBefore = 0;
      previewRow.balanceAfter = row.quantity;
      continue;
    }

    if (!row.productName) {
      addRowError(previewRow, 'Sản phẩm mới cần có tên.');
    }
    if (!row.categoryName) {
      addRowError(previewRow, 'Sản phẩm mới cần có danh mục đã tạo trong Admin.');
    } else {
      const matches = categoryMap.get(normalizeText(row.categoryName)) || [];
      if (matches.length !== 1 || matches[0].status !== 'ACTIVE') {
        addRowError(
          previewRow,
          matches.length > 1
            ? 'Tên danh mục không duy nhất; cần chọn đúng danh mục trong Admin.'
            : 'Không tìm thấy danh mục đang hoạt động có tên khớp chính xác.'
        );
      }
    }
    if (!row.brandName) {
      addRowError(previewRow, 'Sản phẩm mới cần có thương hiệu đã tạo trong Admin.');
    } else {
      const matches = brandMap.get(normalizeText(row.brandName)) || [];
      if (matches.length !== 1 || matches[0].status !== 'ACTIVE') {
        addRowError(
          previewRow,
          matches.length > 1
            ? 'Tên thương hiệu không duy nhất; cần chọn đúng thương hiệu trong Admin.'
            : 'Không tìm thấy thương hiệu đang hoạt động có tên khớp chính xác.'
        );
      }
    }
    if (row.price === null || !Number.isFinite(row.price) || row.price <= 0) {
      addRowError(previewRow, 'Biến thể mới cần có giá bán lớn hơn 0.');
    }
    previewRow.action = 'Tạo sản phẩm và biến thể mới';
    previewRow.balanceBefore = 0;
    previewRow.balanceAfter = row.quantity;
    previewRow.warnings.push(
      'Sản phẩm mới sẽ ở trạng thái ẩn đến khi Admin bổ sung ảnh và kích hoạt.'
    );
  }

  resultRows.forEach(row => {
    if (row.errors.length) row.status = 'error';
  });
  const rowErrors = resultRows.filter(row => row.status === 'error').length;
  return {
    operation: 'import',
    totalRows: rows.length,
    rowErrors,
    canCommit: rowErrors === 0,
    summary: {
      addStock: resultRows.filter(row => row.action === 'Cộng tồn SKU hiện có').length,
      createVariants: resultRows.filter(row => row.action === 'Tạo biến thể mới').length,
      createProducts: new Set(
        rows
          .filter(row => {
            const skuExists = variantMap.has(normalizeText(row.sku));
            const hasCode = row.productCode &&
              (productMap.get(row.productCode) || []).length === 0;
            return !skuExists && hasCode;
          })
          .map(row => row.productCode)
      ).size
    },
    rows: resultRows
  };
};

const buildExportPreview = async ({ db, parsed }) => {
  const { rows, errors: parseErrors } = parsed;
  const resultRows = rows.map(row => ({
    rowNumber: row.rowNumber,
    productCode: row.productCode,
    productName: row.productName,
    categoryName: row.categoryName,
    brandName: row.brandName,
    sku: row.sku,
    color: row.color,
    size: row.size,
    price: row.price,
    stockQuantity: row.stockQuantity,
    variantStatus: row.status,
    quantity: row.quantity,
    action: 'Xuất kho theo SKU',
    status: 'ready',
    errors: [],
    warnings: []
  }));
  const byLine = new Map(resultRows.map(row => [row.rowNumber, row]));
  parseErrors.forEach(error => {
    const target = byLine.get(error.rowNumber);
    if (target) target.errors.push(error.message);
    else {
      resultRows.push({
        rowNumber: error.rowNumber,
        status: 'error',
        errors: [error.message],
        warnings: []
      });
    }
  });
  const skuCounts = new Map();
  rows.forEach(row => {
    if (!row.sku) return;
    const key = normalizeText(row.sku);
    skuCounts.set(key, (skuCounts.get(key) || 0) + 1);
  });
  rows.forEach(row => {
    const previewRow = byLine.get(row.rowNumber);
    if (skuCounts.get(normalizeText(row.sku)) > 1) {
      previewRow.errors.push('SKU xuất hiện nhiều lần trong file.');
    }
  });

  const variants = await queryByInsensitiveValues(
    db.productVariant,
    'sku',
    [...new Set(rows.map(row => row.sku).filter(Boolean))],
    {
      product: {
        select: {
          name: true,
          productCode: true,
          category: { select: { name: true } },
          brand: { select: { name: true } }
        }
      }
    }
  );
  const variantMap = new Map();
  variants.forEach(variant => {
    const key = normalizeText(variant.sku);
    const matches = variantMap.get(key) || [];
    matches.push(variant);
    variantMap.set(key, matches);
  });
  for (const row of rows) {
    const previewRow = byLine.get(row.rowNumber);
    const matches = variantMap.get(normalizeText(row.sku)) || [];
    if (!matches.length) {
      previewRow.errors.push(`Không tìm thấy SKU "${row.sku}" trong hệ thống.`);
      continue;
    }
    if (matches.length > 1) {
      previewRow.errors.push('SKU không duy nhất trong hệ thống.');
      continue;
    }
    const variant = matches[0];
    previewRow.productName = variant.product.name;
    previewRow.productCode = variant.product.productCode || '';
    previewRow.categoryName = variant.product.category.name;
    previewRow.brandName = variant.product.brand.name;
    previewRow.color = variant.color;
    previewRow.size = variant.size;
    previewRow.price = Number(variant.price);
    previewRow.stockQuantity = variant.stockQuantity;
    previewRow.variantStatus = variant.status;
    previewRow.balanceBefore = variant.stockQuantity;
    previewRow.balanceAfter = variant.stockQuantity - row.quantity;
    if (row.note) previewRow.note = row.note;
    const textFields = [
      ['productCode', variant.product.productCode, 'Mã sản phẩm'],
      ['productName', variant.product.name, 'Tên sản phẩm'],
      ['categoryName', variant.product.category.name, 'Danh mục'],
      ['brandName', variant.product.brand.name, 'Thương hiệu'],
      ['color', variant.color, 'Màu sắc'],
      ['size', variant.size, 'Size'],
      ['status', variant.status, 'Trạng thái']
    ];
    textFields.forEach(([field, value, label]) => {
      if (
        row[field] &&
        normalizeText(row[field]) !== normalizeText(value)
      ) {
        previewRow.errors.push(
          `${label} trong file không khớp với SKU hiện tại; hãy tải lại danh sách tồn kho.`
        );
      }
    });
    if (
      row.price !== null &&
      Number(variant.price) !== row.price
    ) {
      previewRow.warnings.push(
        'Giá bán đã thay đổi kể từ khi tải danh sách; giá hiện tại được hiển thị trong bản xem trước.'
      );
    }
    if (
      row.stockQuantity !== null &&
      variant.stockQuantity !== row.stockQuantity
    ) {
      previewRow.warnings.push(
        'Tồn kho đã thay đổi kể từ khi tải danh sách; số tồn trước → sau trong bản xem trước dùng dữ liệu hiện tại.'
      );
    }
    if (variant.stockQuantity < row.quantity) {
      previewRow.errors.push(
        `Tồn hiện tại chỉ còn ${variant.stockQuantity}, không đủ xuất ${row.quantity}.`
      );
    }
  }
  resultRows.forEach(row => {
    if (row.errors.length) row.status = 'error';
  });
  const rowErrors = resultRows.filter(row => row.status === 'error').length;
  return {
    operation: 'export',
    totalRows: rows.length,
    rowErrors,
    canCommit: rowErrors === 0,
    summary: {
      exportVariants: rows.length,
      exportQuantity: rows.reduce(
        (total, row) => total + (Number.isSafeInteger(row.quantity) ? row.quantity : 0),
        0
      )
    },
    rows: resultRows
  };
};

module.exports = { buildImportPreview, buildExportPreview };
