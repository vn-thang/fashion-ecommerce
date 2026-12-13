const prisma = require('../src/config/database');
const {
  extractSizeChartFromDescription
} = require('../src/modules/product/sizeChartSeed');

const applyChanges = process.argv.includes('--apply');

const seedSizeCharts = async () => {
  const products = await prisma.product.findMany({
    where: { description: { not: null } },
    select: {
      id: true,
      name: true,
      description: true,
      sizeChart: true
    },
    orderBy: { name: 'asc' }
  });

  const candidates = products
    .filter(product => product.sizeChart === null)
    .map(product => ({
      id: product.id,
      name: product.name,
      sizeChart: extractSizeChartFromDescription(product.description)
    }))
    .filter(product => product.sizeChart);

  console.log(
    `${applyChanges ? 'Đang áp dụng' : 'Chế độ xem trước'}: tìm thấy ${candidates.length} sản phẩm có khoảng số đo rõ ràng trong mô tả.`
  );

  for (const product of candidates) {
    console.log(
      `${product.name}: ${JSON.stringify(product.sizeChart)}`
    );
  }

  if (!applyChanges) {
    console.log('Chưa ghi dữ liệu. Thêm --apply để lưu vào database.');
    return;
  }

  let updated = 0;
  for (const product of candidates) {
    await prisma.product.update({
      where: { id: product.id },
      data: { sizeChart: product.sizeChart }
    });
    updated += 1;
  }

  console.log(`Đã cập nhật bảng size cho ${updated} sản phẩm.`);
};

seedSizeCharts()
  .catch(error => {
    console.error('Không thể seed bảng size:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
