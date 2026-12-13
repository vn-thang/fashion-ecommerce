const SIZE_LABEL =
  '(?:ONE\\s*SIZE|XXXL|XXL|XXS|XL|XS|S|M|L|\\d{1,2})';
const SIZE_LINE = new RegExp(
  `^\\s*(?:[*•-]\\s*)?(?:\\d+[.)]\\s*)?(?:size\\s*)?(${SIZE_LABEL})\\s*[:：]\\s*(.*)$`,
  'i'
);
const MEASUREMENT_RANGES = [
  {
    pattern:
      /(\d+(?:[.,]\d+)?)\s*(?:-|–|—|~|đến|tới)\s*(\d+(?:[.,]\d+)?)\s*kg\b/gi,
    minKey: 'minWeightKg',
    maxKey: 'maxWeightKg',
    lower: 1,
    upper: 300
  },
  {
    pattern:
      /(?:chiều\s*cao|height|cao)\s*(?:phù\s*hợp(?:\s*với)?\s*)?(?:từ\s*)?[:：]?\s*(\d+(?:[.,]\d+)?)\s*(?:-|–|—|~|đến|tới)\s*(\d+(?:[.,]\d+)?)\s*cm\b/gi,
    minKey: 'minHeightCm',
    maxKey: 'maxHeightCm',
    lower: 30,
    upper: 250
  }
];

const extractSizeChartFromDescription = description => {
  const chart = {};
  const lines = String(description || '').split(/\r?\n/);

  for (const line of lines) {
    const match = line.match(SIZE_LINE);
    if (!match) continue;

    const size = match[1].replace(/\s+/g, ' ').toUpperCase();
    const ranges = chart[size] || {};
    for (const {
      pattern,
      minKey,
      maxKey,
      lower,
      upper
    } of MEASUREMENT_RANGES) {
      pattern.lastIndex = 0;
      let rangeMatch;

      while ((rangeMatch = pattern.exec(match[2])) !== null) {
        const min = Number(rangeMatch[1].replace(',', '.'));
        const max = Number(rangeMatch[2].replace(',', '.'));

        if (
          !Number.isFinite(min) ||
          !Number.isFinite(max) ||
          min < lower ||
          max > upper ||
          min >= max
        ) {
          continue;
        }

        if (
          (ranges[minKey] !== undefined && ranges[minKey] !== min) ||
          (ranges[maxKey] !== undefined && ranges[maxKey] !== max)
        ) {
          return null;
        }

        ranges[minKey] = min;
        ranges[maxKey] = max;
      }
    }

    if (Object.keys(ranges).length) chart[size] = ranges;
  }

  return Object.keys(chart).length ? chart : null;
};

module.exports = { extractSizeChartFromDescription };
