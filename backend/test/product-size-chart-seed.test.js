const assert = require('node:assert/strict');
const test = require('node:test');

const {
  extractSizeChartFromDescription
} = require('../src/modules/product/sizeChartSeed');

test('extracts explicit weight ranges from common product description lines', () => {
  const chart = extractSizeChartFromDescription(
    [
      '4. Chọn size:',
      '* S: 42 - 48kg',
      '* M: 48–55 kg',
      'L: 55 đến 61 kg',
      'XL: 61~68kg',
      'Size XS: 38 - 42 kg',
      'M: 48 - 55kg, chiều cao phù hợp 160 - 175cm'
    ].join('\n')
  );

  assert.deepEqual(chart, {
    S: { minWeightKg: 42, maxWeightKg: 48 },
    M: {
      minWeightKg: 48,
      maxWeightKg: 55,
      minHeightCm: 160,
      maxHeightCm: 175
    },
    L: { minWeightKg: 55, maxWeightKg: 61 },
    XL: { minWeightKg: 61, maxWeightKg: 68 },
    XS: { minWeightKg: 38, maxWeightKg: 42 }
  });
});

test('does not infer ranges that are missing, malformed, or conflicting', () => {
  assert.equal(
    extractSizeChartFromDescription('Form dáng rộng, size M thoải mái.'),
    null
  );
  assert.equal(
    extractSizeChartFromDescription('S: 48 - 42kg'),
    null
  );
  assert.deepEqual(
    extractSizeChartFromDescription('S: chiều cao 150 - 160cm'),
    { S: { minHeightCm: 150, maxHeightCm: 160 } }
  );
  assert.equal(
    extractSizeChartFromDescription('S: 70 - 75cm'),
    null
  );
  assert.equal(
    extractSizeChartFromDescription(
      'S: 42 - 48kg\nS: 43 - 49kg'
    ),
    null
  );
});
