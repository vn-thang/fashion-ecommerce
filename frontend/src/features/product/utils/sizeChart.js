const SIZE_LABEL_PATTERN =
  /^(?:XXS|XS|S|M|L|XL|XXL|XXXL|ONE SIZE|\d{1,2})$/i;
const RANGE_FIELDS = [
  {
    min: 'minWeightKg',
    max: 'maxWeightKg',
    label: 'cân nặng',
    lower: 1,
    upper: 300
  },
  {
    min: 'minHeightCm',
    max: 'maxHeightCm',
    label: 'chiều cao',
    lower: 30,
    upper: 250
  }
];

export const sizeChartToRows = sizeChart => {
  if (!sizeChart || typeof sizeChart !== 'object' || Array.isArray(sizeChart)) {
    return [];
  }

  return Object.entries(sizeChart).map(([size, ranges]) => ({
    size,
    minWeightKg: ranges?.minWeightKg == null
      ? ''
      : String(ranges.minWeightKg),
    maxWeightKg: ranges?.maxWeightKg == null
      ? ''
      : String(ranges.maxWeightKg),
    minHeightCm: ranges?.minHeightCm == null
      ? ''
      : String(ranges.minHeightCm),
    maxHeightCm: ranges?.maxHeightCm == null
      ? ''
      : String(ranges.maxHeightCm)
  }));
};

export const serializeSizeChartRows = rows => {
  const chart = {};

  for (const [index, row] of rows.entries()) {
    const size = String(row.size || '')
      .trim()
      .replace(/\s+/g, ' ')
      .toUpperCase();
    const hasRangeInput = RANGE_FIELDS.some(
      ({ min, max }) =>
        String(row[min] ?? '').trim() ||
        String(row[max] ?? '').trim()
    );

    if (!size && !hasRangeInput) continue;

    if (!SIZE_LABEL_PATTERN.test(size)) {
      return {
        chart: null,
        error: `Dòng ${index + 1}: nhập size hợp lệ, ví dụ S, M, XL, 38 hoặc One Size.`
      };
    }

    if (chart[size]) {
      return {
        chart: null,
        error: `Size ${size} đang bị trùng. Mỗi size chỉ nhập một lần.`
      };
    }

    const normalizedRanges = {};
    for (const { min, max, label, lower, upper } of RANGE_FIELDS) {
      const minValue = String(row[min] ?? '').trim();
      const maxValue = String(row[max] ?? '').trim();
      if (!minValue && !maxValue) continue;

      const minNumber = Number(minValue);
      const maxNumber = Number(maxValue);
      if (
        !minValue ||
        !maxValue ||
        !Number.isFinite(minNumber) ||
        !Number.isFinite(maxNumber) ||
        minNumber < lower ||
        maxNumber > upper ||
        minNumber >= maxNumber
      ) {
        return {
          chart: null,
          error: `Dòng ${index + 1}: kiểm tra khoảng ${label}; cần nhập đủ giá trị từ/đến và giá trị từ phải nhỏ hơn giá trị đến.`
        };
      }

      normalizedRanges[min] = minNumber;
      normalizedRanges[max] = maxNumber;
    }

    if (!Object.keys(normalizedRanges).length) {
      return {
        chart: null,
        error: `Dòng ${index + 1}: nhập khoảng cân nặng hoặc chiều cao cho size ${size}.`
      };
    }

    chart[size] = normalizedRanges;
  }

  return { chart: Object.keys(chart).length ? chart : null, error: '' };
};
