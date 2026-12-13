const assert = require('node:assert/strict');
const test = require('node:test');

const { parseSizeChart } = require('../src/modules/product/sizeChart');

test('size chart accepts structured weight and height ranges', () => {
  assert.deepEqual(
    parseSizeChart(
      '{"S":{"minWeightKg":42,"maxWeightKg":48},"M":{"minHeightCm":160,"maxHeightCm":175}}'
    ),
    {
      S: { minWeightKg: 42, maxWeightKg: 48 },
      M: { minHeightCm: 160, maxHeightCm: 175 }
    }
  );
});

test('size chart rejects malformed, partial, and impossible ranges', () => {
  for (const invalid of [
    '{invalid json',
    '{"S":{"minWeightKg":42}}',
    '{"S":{"minWeightKg":60,"maxWeightKg":50}}',
    '{"S":{"minWeightKg":"42","maxWeightKg":48}}',
    '{"UNKNOWN":{"minWeightKg":42,"maxWeightKg":48}}'
  ]) {
    assert.throws(() => parseSizeChart(invalid), error => error.statusCode === 400);
  }
});

test('empty size charts clear the structured chart', () => {
  assert.equal(parseSizeChart('null'), null);
  assert.equal(parseSizeChart(''), null);
});
