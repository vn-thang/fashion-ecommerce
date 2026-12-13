const MAX_PRODUCTS = 6;
const MAX_AI_PRICE_VND = 1000000000;
const BODY_SIZE_QUERY_PATTERN =
  /\b\d{2,3}\s?kg\b|cân nặng|chiều cao|cao\s?\d{2,3}\s?cm/i;
const EXPLICIT_SIZE_LABEL_PATTERN =
  /\b(?:XS|S|M|L|XL|XXL|XXXL)\b/i;
const EXPLICIT_SIZE_RANGE_PATTERN =
  /\b\d{2,3}\s*(?:-|–|~|đến|tới)\s*\d{2,3}\s*(?:kg|cm)\b/i;
const PRODUCT_COMPARISON_PATTERN =
  /so sánh|điểm khác biệt|khác nhau|nên chọn mẫu nào|nên chọn cái nào/i;
const DRESS_CATEGORY_PATTERN = /\b(vay|dam|dress|skirt)\b/;
const AUDIENCE_CATEGORY_NAMES = new Set([
  'Thời trang nam',
  'Thời trang nữ'
]);
const GENDER_SEARCH_TERMS = new Set([
  'nam', 'nu', 'dan', 'ong', 'phu', 'gioi', 'con', 'gai', 'trai',
  'men', 'man', 'male', 'women', 'woman', 'female', 'girl', 'girls',
  'boy', 'boys', 'cho', 'danh', 'hop', 'voi'
]);
const DRESS_CATEGORY_TERMS = new Set([
  'vay', 'dam', 'dress', 'skirt', 'gown', 'chan'
]);
const SOFT_PRODUCT_INTENT_TERMS = new Set([
  'du', 'tiec', 'party', 'occasion', 'cong', 'so', 'di', 'lam',
  'choi', 'dao', 'pho', 'hang', 'ngay', 'thuong', 'lich', 'sang',
  'trong', 'tre', 'trung', 'thoai', 'mai', 'nang', 'dong', 'mua',
  'he', 'cuoi', 'wedding', 'maxi', 'for', 'event', 'evening',
  'cocktail', 'formal', 'da', 'hoi'
]);
const DRESS_OCCASION_RELEVANCE = [
  {
    pattern: /\b(du tiec|di tiec|party|occasion|event|dam cuoi|wedding|da hoi|evening|cocktail|formal)\b/,
    positive: ['satin', 'body', 'hoa nhi', 'midi', 'xep ly', 'blazer', 'thanh lich'],
    negative: ['casual', 'basic']
  },
  {
    pattern: /\b(cong so|di lam|office|work)\b/,
    positive: ['blazer', 'so mi', 'that eo', 'thanh lich', 'midi'],
    negative: ['casual']
  },
  {
    pattern: /\b(hang ngay|thuong ngay|di choi|dao pho|casual|daily)\b/,
    positive: ['cotton', 'linen', 'casual', 'basic', 'polo'],
    negative: []
  }
];

const formatVnd = amount =>
  `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`;

const extractProductDescriptionField = (description, labels) => {
  const labelPattern = new RegExp(
    `(?:^|[\\n;])\\s*(?:[*•-]\\s*)?(?:${labels})\\s*:\\s*([^\\n;]+)`,
    'i'
  );
  const value = String(description || '').match(labelPattern)?.[1];

  return value
    ? value.trim().replace(/\s+/g, ' ').slice(0, 160).replace(/[.,; ]+$/, '')
    : '';
};

const getProductComparisonDetails = product => {
  const description = product.description || '';
  const material = extractProductDescriptionField(
    description,
    'chất liệu'
  );
  const form = extractProductDescriptionField(description, 'form|phom');
  const design = extractProductDescriptionField(
    description,
    'kiểu dáng'
  );
  const usage = extractProductDescriptionField(
    description,
    'công dụng|phù hợp'
  );
  const details = [];

  if (material) details.push(material);

  const designDetails = [design, form].filter(Boolean);
  if (designDetails.length) details.push(designDetails.join(', '));
  if (usage) details.push(`phù hợp ${usage}`);

  if (details.length) return details.slice(0, 3).join('; ');

  const normalizedName = normalizeForSearch(product.name || '');
  const nameFeatures = [];
  if (normalizedName.includes('oversized')) {
    nameFeatures.push('phom oversized');
  }
  if (normalizedName.includes('linen blend')) {
    nameFeatures.push('tên mẫu ghi Linen Blend');
  }
  if (normalizedName.includes('satin')) {
    nameFeatures.push('tên mẫu ghi chất liệu satin');
  }
  if (normalizedName.includes('blazer')) {
    nameFeatures.push('thiết kế blazer');
  }

  return nameFeatures.join('; ');
};

const formatProductPriceRange = product => {
  const minPrice =
    product.minPrice === null || product.minPrice === undefined
      ? NaN
      : Number(product.minPrice);
  const maxPrice =
    product.maxPrice === null || product.maxPrice === undefined
      ? NaN
      : Number(product.maxPrice);

  if (!Number.isFinite(minPrice) || !Number.isFinite(maxPrice)) {
    return 'chưa có dữ liệu giá';
  }

  return minPrice === maxPrice
    ? formatVnd(minPrice)
    : `${formatVnd(minPrice)}–${formatVnd(maxPrice)}`;
};

const formatProductComparisonReply = products => {
  const [first, second] = products;
  const firstPrice = {
    min: first.minPrice === null || first.minPrice === undefined
      ? NaN
      : Number(first.minPrice),
    max: first.maxPrice === null || first.maxPrice === undefined
      ? NaN
      : Number(first.maxPrice)
  };
  const secondPrice = {
    min: second.minPrice === null || second.minPrice === undefined
      ? NaN
      : Number(second.minPrice),
    max: second.maxPrice === null || second.maxPrice === undefined
      ? NaN
      : Number(second.maxPrice)
  };
  const minPriceDifference = firstPrice.min - secondPrice.min;
  const maxPriceDifference = firstPrice.max - secondPrice.max;
  const priceDifference =
    Number.isFinite(firstPrice.min) &&
    Number.isFinite(firstPrice.max) &&
    Number.isFinite(secondPrice.min) &&
    Number.isFinite(secondPrice.max) &&
    firstPrice.min > secondPrice.min &&
    firstPrice.max > secondPrice.max
    ? ` (mẫu thứ hai thấp hơn ${
        minPriceDifference === maxPriceDifference
          ? formatVnd(minPriceDifference)
          : `${formatVnd(minPriceDifference)}–${formatVnd(maxPriceDifference)}`
      })`
      : '';
  const firstDetails = getProductComparisonDetails(first);
  const secondDetails = getProductComparisonDetails(second);
  const lines = ['So sánh nhanh:'];

  if (firstDetails) {
    lines.push(`• **${first.name}:** ${firstDetails}.`);
  }
  if (secondDetails) {
    lines.push(`• **${second.name}:** ${secondDetails}.`);
  }
  if (
    Number.isFinite(firstPrice.min) &&
    Number.isFinite(firstPrice.max) &&
    Number.isFinite(secondPrice.min) &&
    Number.isFinite(secondPrice.max)
  ) {
    lines.push(
      `• **Giá:** ${formatProductPriceRange(first)} so với ${formatProductPriceRange(second)}${priceDifference}.`
    );
  }

  return lines.join('\n');
};

const normalizeForSearch = value =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();

const getRequestedAudienceCategory = message => {
  const normalizedMessage = normalizeForSearch(message).replace(
    /\bnam\s+(?:nay|ngoai|sau)\b/g,
    ' '
  );
  const femaleIntent =
    /\b(?:ao|quan|do|giay|dep|tui|trang phuc|thoi trang|san pham)\s+nu\b|\b(?:cho|danh cho|phu hop voi)\s+(?:phu )?nu\b|\b(?:phu nu|con gai|nu gioi|women|woman|female|girls?)\b/.test(
      normalizedMessage
    );
  const maleIntent =
    /\b(?:ao|quan|do|giay|dep|tui|trang phuc|thoi trang|san pham)\s+nam\b|\b(?:cho|danh cho|phu hop voi)\s+nam\b|\b(?:nam gioi|dan ong|con trai|men|man|male|boys?)\b/.test(
      normalizedMessage
    );

  if (femaleIntent === maleIntent) return null;
  return femaleIntent ? 'Thời trang nữ' : 'Thời trang nam';
};

const removeAudienceTermsFromSearch = search => {
  if (!search) return search;

  const terms = search.trim().split(/\s+/);
  const hasAudienceTerm = terms.some(term =>
    GENDER_SEARCH_TERMS.has(
      normalizeForSearch(term).replace(/[^\p{L}\p{N}]/gu, '')
    )
  );
  if (!hasAudienceTerm) return search;

  const filteredTerms = terms.filter(
    term =>
      !GENDER_SEARCH_TERMS.has(
        normalizeForSearch(term).replace(/[^\p{L}\p{N}]/gu, '')
      )
  );
  const remainingTerms = filteredTerms.map(normalizeForSearch);
  const onlyGenericClothingTerms = remainingTerms.every(term =>
    ['ao', 'quan', 'do', 'trang', 'thoi', 'san', 'pham'].includes(term)
  );

  return onlyGenericClothingTerms ? undefined : filteredTerms.join(' ');
};

const normalizeSearchArguments = args => {
  if (!args || typeof args !== 'object' || Array.isArray(args)) {
    return null;
  }

  const normalized = {};

  if (args.search !== undefined) {
    if (
      typeof args.search !== 'string' ||
      args.search.trim().length > 100 ||
      (args.search.trim() &&
        normalizeForSearch(args.search.trim())
          .replace(/[^\p{L}\p{N}]/gu, '')
          .length < 2)
    ) {
      return null;
    }
    if (args.search.trim()) normalized.search = args.search.trim();
  }

  if (args.categoryName !== undefined) {
    if (
      typeof args.categoryName !== 'string' ||
      args.categoryName.trim().length > 80
    ) return null;
    if (args.categoryName.trim()) {
      normalized.categoryName = args.categoryName.trim();
    }
  }

  if (args.brandName !== undefined) {
    if (
      typeof args.brandName !== 'string' ||
      args.brandName.trim().length > 80
    ) return null;
    if (args.brandName.trim()) {
      normalized.brandName = args.brandName.trim();
    }
  }

  if (args.color !== undefined) {
    if (typeof args.color !== 'string' || args.color.trim().length > 50) {
      return null;
    }
    if (args.color.trim()) normalized.color = args.color.trim();
  }

  if (args.size !== undefined) {
    if (typeof args.size !== 'string' || args.size.trim().length > 20) {
      return null;
    }
    if (args.size.trim()) normalized.size = args.size.trim();
  }

  if (
    args.minPrice !== undefined &&
    (!Number.isFinite(args.minPrice) ||
      args.minPrice < 0 ||
      args.minPrice > MAX_AI_PRICE_VND)
  ) return null;
  if (args.minPrice !== undefined) {
    normalized.minPrice = args.minPrice;
  }

  if (
    args.maxPrice !== undefined &&
    (!Number.isFinite(args.maxPrice) ||
      args.maxPrice < 0 ||
      args.maxPrice > MAX_AI_PRICE_VND)
  ) return null;
  if (args.maxPrice !== undefined) {
    normalized.maxPrice = args.maxPrice;
  }

  if (
    normalized.minPrice !== undefined &&
    normalized.maxPrice !== undefined &&
    normalized.minPrice > normalized.maxPrice
  ) {
    return null;
  }

  if (!Object.keys(normalized).length) return null;
  return normalized;
};

const stripRepeatedProductListLines = (text, products) => {
  const productNames = products
    .map(product => normalizeForSearch(product.name || ''))
    .filter(Boolean);

  if (!productNames.length) return text;

  return text
    .split('\n')
    .filter(line => {
      const listItem = /^\s*(?:\d+[.)]|[-*])\s+/.test(line);
      if (!listItem) return true;

      const normalizedLine = normalizeForSearch(line);
      return !productNames.some(name => normalizedLine.includes(name));
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const getDressSearchPlans = (filters, messageContext = '') => {
  const searchContext = normalizeForSearch(
    [filters.search, filters.categoryName, messageContext]
      .filter(Boolean)
      .join(' ')
  );

  if (!DRESS_CATEGORY_PATTERN.test(searchContext)) return [filters];

  const categoryFilters = {
    ...filters,
    categoryName: AUDIENCE_CATEGORY_NAMES.has(filters.categoryName)
      ? filters.categoryName
      : 'Váy & Đầm'
  };
  const broadSearch = String(filters.search || '')
    .trim()
    .split(/\s+/)
    .filter(word => {
      const normalizedWord = normalizeForSearch(word);
      return (
        normalizedWord &&
        !DRESS_CATEGORY_TERMS.has(normalizedWord) &&
        !SOFT_PRODUCT_INTENT_TERMS.has(normalizedWord) &&
        normalizedWord !== 'nu' &&
        normalizedWord !== 'nam'
      );
    })
    .join(' ');
  const broadFilters = {
    ...categoryFilters,
    search: broadSearch || undefined
  };
  const plans = [categoryFilters];

  if (
    broadFilters.search !== categoryFilters.search ||
    broadFilters.categoryName !== categoryFilters.categoryName
  ) {
    plans.push(broadFilters);
  }

  return plans;
};

const scoreDressSearchResult = (product, query, intent = query) => {
  const normalizedQuery = normalizeForSearch(query);
  const normalizedIntent = normalizeForSearch(intent);
  const normalizedName = normalizeForSearch(product.name || '');
  const queryTerms = normalizedQuery
    .split(/[^\p{L}\p{N}]+/u)
    .filter(term =>
      term.length > 1 &&
      !DRESS_CATEGORY_TERMS.has(term) &&
      !SOFT_PRODUCT_INTENT_TERMS.has(term) &&
      term !== 'nu' &&
      term !== 'nam'
    );
  let score = queryTerms.reduce(
    (total, term) => total + (normalizedName.includes(term) ? 3 : 0),
    0
  );

  DRESS_OCCASION_RELEVANCE.forEach(({ pattern, positive, negative }) => {
    if (!pattern.test(normalizedIntent)) return;
    score += positive.reduce(
      (total, term) => total + (normalizedName.includes(term) ? 2 : 0),
      0
    );
    score -= negative.reduce(
      (total, term) => total + (normalizedName.includes(term) ? 1 : 0),
      0
    );
  });

  return score;
};

const mapVariants = variants =>
  (variants || []).map(variant => {
    const flash =
      variant.flashSaleVariants?.[0] ||
      (variant.isFlashSale ? variant : null);
    const stockQuantity = Number(variant.stockQuantity || 0);
    const flashSaleStock =
      flash?.flashSaleStock === null ||
      flash?.flashSaleStock === undefined
        ? null
        : Number(flash.flashSaleStock);
    const availableQuantity =
      flash && flashSaleStock !== null
        ? Math.min(stockQuantity, flashSaleStock)
        : stockQuantity;

    return {
      color: variant.color || null,
      size: variant.size || null,
      price:
        flash?.flashSalePrice !== null &&
        flash?.flashSalePrice !== undefined
          ? Number(flash.flashSalePrice)
          : Number(variant.price),
      originalPrice: Number(variant.price),
      availableQuantity,
      inStock: availableQuantity > 0,
      isFlashSale: Boolean(flash)
    };
  });

const mapProduct = product => {
  const variants = mapVariants(product.variants);
  const availableVariants = variants.filter(variant => variant.inStock);
  const availablePrices = availableVariants
    .map(variant => variant.price)
    .filter(Number.isFinite);

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    thumbnailUrl:
      product.thumbnailUrl || product.images?.[0]?.imageUrl || null,
    brandName: product.brand?.name || null,
    categoryName: product.category?.name || null,
    description: product.description || null,
    sizeChart: product.sizeChart || null,
    minPrice: availablePrices.length
      ? Math.min(...availablePrices)
      : product.minPrice ?? null,
    maxPrice: availablePrices.length
      ? Math.max(...availablePrices)
      : product.maxPrice ?? null,
    isFlashSale: Boolean(product.isFlashSale),
    colors: [...new Set(
      availableVariants.map(variant => variant.color).filter(Boolean)
    )],
    sizes: [...new Set(
      availableVariants.map(variant => variant.size).filter(Boolean)
    )],
    variants,
    inStock: availableVariants.length > 0,
    checkedAt: new Date().toISOString()
  };
};

const formatSizeChartForPrompt = sizeChart => {
  if (
    !sizeChart ||
    typeof sizeChart !== 'object' ||
    Array.isArray(sizeChart)
  ) return '';

  return Object.entries(sizeChart)
    .map(([size, range]) => {
      if (!range || typeof range !== 'object') return '';
      const bounds = [];
      if (
        Number.isFinite(range.minWeightKg) &&
        Number.isFinite(range.maxWeightKg)
      ) {
        bounds.push(`${range.minWeightKg}-${range.maxWeightKg}kg`);
      }
      if (
        Number.isFinite(range.minHeightCm) &&
        Number.isFinite(range.maxHeightCm)
      ) {
        bounds.push(`${range.minHeightCm}-${range.maxHeightCm}cm`);
      }
      return bounds.length ? `${size}: ${bounds.join(', ')}` : '';
    })
    .filter(Boolean)
    .join('; ');
};

const mapProductDetails = product => {
  const mappedProduct = mapProduct(product);
  const prices = mappedProduct.variants
    .filter(variant => variant.inStock)
    .map(variant => variant.price)
    .filter(Number.isFinite);

  return {
    ...mappedProduct,
    minPrice: prices.length ? Math.min(...prices) : null,
    maxPrice: prices.length ? Math.max(...prices) : null,
    isFlashSale: mappedProduct.variants.some(
      variant => variant.isFlashSale
    ),
    description: product.description || null,
    sizeChart: product.sizeChart || null,
    rating: Number(product.rating || 0),
    reviewCount: Number(product.reviewCount || 0),
    images: (product.images || [])
      .slice(0, 5)
      .map(image => image.imageUrl)
  };
};
const createProductTools = ({ catalogService, createError }) => {
  const searchProducts = async (args, messageContext = '') => {
    const parsedFilters = normalizeSearchArguments(args || {});
    if (!parsedFilters) return [];
    const audienceCategory = getRequestedAudienceCategory(messageContext);
    const filters = audienceCategory
      ? {
          ...parsedFilters,
          categoryName: audienceCategory,
          search: removeAudienceTermsFromSearch(parsedFilters.search)
        }
      : parsedFilters;

    try {
      const plans = getDressSearchPlans(filters, messageContext);
      const productsById = new Map();
      const exactMatchIds = new Set();
      const normalizedMessageContext =
        normalizeForSearch(messageContext);
      const hasDressOccasionIntent = DRESS_OCCASION_RELEVANCE.some(
        ({ pattern }) => pattern.test(normalizedMessageContext)
      );

      for (const [index, plan] of plans.entries()) {
        const result = await catalogService.getProductsClient({
          ...plan,
          inStockOnly: true,
          page: 1,
          limit: index === 0 ? MAX_PRODUCTS : 30,
          sortBy: 'bestSeller'
        });
        const products = result.products
          .map(mapProduct)
          .filter(product => product.inStock);

        products.forEach(product => {
          productsById.set(product.id, product);
          if (index === 0) exactMatchIds.add(product.id);
        });
      }

      const products = [...productsById.values()];
      if (plans.length > 1 || hasDressOccasionIntent) {
        const query = [filters.search, filters.categoryName]
          .filter(Boolean)
          .join(' ');
        products.sort((left, right) => {
          const exactMatchDifference =
            Number(exactMatchIds.has(right.id)) -
            Number(exactMatchIds.has(left.id));
          if (exactMatchDifference) return exactMatchDifference;

          return (
            scoreDressSearchResult(
              right,
              query,
              messageContext || query
            ) -
            scoreDressSearchResult(
              left,
              query,
              messageContext || query
            )
          );
        });
      }

      return products.slice(0, MAX_PRODUCTS);
    } catch (error) {
      console.error('[AI] Product lookup failed:', error.message);
      throw createError(
        503,
        'Không thể tra cứu sản phẩm lúc này. Vui lòng thử lại.'
      );
    }
  };

  const getProductDetails = async args => {
    let product;

    try {
      if (
        typeof args.productId === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          args.productId
        )
      ) {
        product = await catalogService.getProductByIdClient(
          args.productId
        );
      } else if (
        typeof args.slug === 'string' &&
        /^[a-z0-9-]{1,255}$/i.test(args.slug)
      ) {
        product = await catalogService.getProductBySlugClient(
          args.slug
        );
      } else {
        return [];
      }

      return [mapProductDetails(product)];
    } catch (error) {
      if (error.message === 'Không tìm thấy sản phẩm!') {
        return [];
      }

      console.error('[AI] Product detail lookup failed:', error.message);
      throw createError(
        503,
        'Không thể tải chi tiết sản phẩm lúc này. Vui lòng thử lại.'
      );
    }
  };
  return { searchProducts, getProductDetails };
};

module.exports = {
  MAX_PRODUCTS,
  BODY_SIZE_QUERY_PATTERN,
  EXPLICIT_SIZE_LABEL_PATTERN,
  EXPLICIT_SIZE_RANGE_PATTERN,
  PRODUCT_COMPARISON_PATTERN,
  normalizeForSearch,
  stripRepeatedProductListLines,
  formatSizeChartForPrompt,
  formatProductComparisonReply,
  createProductTools
};
