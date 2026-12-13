const SIZE_LABEL_PATTERN = /^(?:XXS|XS|S|M|L|XL|XXL|XXXL|ONE SIZE|\d{1,2})$/i;
const RANGE_FIELDS = [
  ['minWeightKg', 'maxWeightKg', 1, 300],
  ['minHeightCm', 'maxHeightCm', 30, 250]
];
const ALLOWED_RANGE_KEYS = new Set(
  RANGE_FIELDS.flatMap(([minKey, maxKey]) => [minKey, maxKey])
);

const createSizeChartError = message => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

const parseSizeChart = input => {
  if (input === undefined || input === null || input === '') return null;

  let chart = input;
  if (typeof chart === 'string') {
    if (!chart.trim()) return null;
    try {
      chart = JSON.parse(chart);
    } catch {
      throw createSizeChartError(
        'Bảng size phải là JSON hợp lệ theo cấu trúc size và khoảng cân nặng/chiều cao.'
      );
    }
  }

  if (chart === null) return null;

  if (
    !chart ||
    typeof chart !== 'object' ||
    Array.isArray(chart) ||
    Object.keys(chart).length > 10
  ) {
    throw createSizeChartError('Bảng size không hợp lệ.');
  }

  const normalized = {};
  for (const [size, rawRanges] of Object.entries(chart)) {
    if (
      !SIZE_LABEL_PATTERN.test(size) ||
      !rawRanges ||
      typeof rawRanges !== 'object' ||
      Array.isArray(rawRanges)
    ) {
      throw createSizeChartError('Tên size hoặc khoảng số đo trong bảng size không hợp lệ.');
    }
    if (Object.keys(rawRanges).some(key => !ALLOWED_RANGE_KEYS.has(key))) {
      throw createSizeChartError(
        `Bảng size ${size} chỉ nhận khoảng cân nặng và chiều cao.`
      );
    }

    const ranges = {};
    for (const [minKey, maxKey, lowerBound, upperBound] of RANGE_FIELDS) {
      const min = rawRanges[minKey];
      const max = rawRanges[maxKey];
      if (min === undefined && max === undefined) continue;

      if (
        typeof min !== 'number' ||
        typeof max !== 'number' ||
        !Number.isFinite(min) ||
        !Number.isFinite(max) ||
        min < lowerBound ||
        max > upperBound ||
        min >= max
      ) {
        throw createSizeChartError(
          `Khoảng ${minKey}/${maxKey} của size ${size} không hợp lệ.`
        );
      }

      ranges[minKey] = min;
      ranges[maxKey] = max;
    }

    if (!Object.keys(ranges).length) {
      throw createSizeChartError(
        `Size ${size} cần có khoảng cân nặng hoặc chiều cao.`
      );
    }

    normalized[size.toUpperCase()] = ranges;
  }

  return Object.keys(normalized).length ? normalized : null;
};

module.exports = { parseSizeChart };
