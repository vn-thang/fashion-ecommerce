const aiRepository = require('./ai.repository');
const geminiService = require('./gemini.service');
const productService = require('../product/product.service');
const orderService = require('../order/order.service');
const { retrievePolicyDocuments } = require('./policyKnowledge');
const humanHandoffService = require('./handoff.service');

const MAX_MESSAGE_LENGTH = 2000;
const MAX_CONTEXT_MESSAGES = 12;
const MAX_HISTORY_MESSAGES = 50;
const MAX_PRODUCTS = 6;
const MAX_POLICY_SOURCES = 3;
const MAX_RELEVANT_CONVERSATIONS = 2;
const MAX_MEMORY_LENGTH = 2500;
const SUMMARY_INTERVAL_MESSAGES = 12;
const MAX_SUMMARY_MESSAGES = 20;
const MAX_FEEDBACK_COMMENT_LENGTH = 1000;
const DEFAULT_DAILY_COST_LIMIT_USD = 5;
const DEFAULT_INPUT_COST_PER_MILLION = 0.15;
const DEFAULT_OUTPUT_COST_PER_MILLION = 0.60;
const MAX_AI_PRICE_VND = 1000000000;

const MEMORY_REFERENCE_PATTERN =
  /lần trước|hôm trước|trước đó|hồi trước|lúc nãy|đã hỏi|đã xem|vừa hỏi|vừa nói|mẫu đó|sản phẩm đó|cái đó|như lần/i;
const POLICY_QUERY_PATTERN =
  /giao hàng|vận chuyển|ship|trả hàng|đổi trả|hoàn tiền|thanh toán|bảo mật|chính sách|phí giao|phí vận chuyển|thời hạn đổi|thời gian giao|hủy đơn|huỷ đơn/i;
const SUPPORT_CONTACT_QUERY_PATTERN =
  /hotline|zalo|chat với nhân viên|nhân viên hỗ trợ|chăm sóc khách hàng|liên hệ.{0,50}(?:nhân viên|hỗ trợ)|(?:nhân viên|hỗ trợ).{0,50}liên hệ/i;
const BODY_SIZE_QUERY_PATTERN =
  /\b\d{2,3}\s?kg\b|cân nặng|chiều cao|cao\s?\d{2,3}\s?cm/i;
const PRODUCT_COMPARISON_PATTERN =
  /so sánh|điểm khác biệt|khác nhau|nên chọn mẫu nào|nên chọn cái nào/i;
const DRESS_CATEGORY_PATTERN = /\b(vay|dam|dress|skirt)\b/;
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

const MEMORY_STOP_WORDS = new Set([
  'toi', 'minh', 'ban', 'shop', 'hom', 'truoc', 'do', 'cai',
  'mau', 'hoi', 'lan', 'nay', 'gio', 'giup', 'nhe', 'voi',
  'la', 'va', 'co', 'the', 'da', 'tung', 've', 'cho', 'cua',
  'nhu', 'ay', 'sau', 'luc', 'vua'
]);

const createError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const readPositiveNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

const getCostConfiguration = () => ({
  dailyLimitUsd: readPositiveNumber(
    process.env.AI_DAILY_COST_LIMIT_USD,
    DEFAULT_DAILY_COST_LIMIT_USD
  ),
  inputCostPerMillion: readPositiveNumber(
    process.env.AI_COST_PER_1M_INPUT_USD,
    DEFAULT_INPUT_COST_PER_MILLION
  ),
  outputCostPerMillion: readPositiveNumber(
    process.env.AI_COST_PER_1M_OUTPUT_USD,
    DEFAULT_OUTPUT_COST_PER_MILLION
  )
});

const estimateRequestCost = (usage, costConfig) => {
  const inputTokens = Number(usage?.inputTokens) || 0;
  const outputTokens = Number(usage?.outputTokens) || 0;

  return (
    (inputTokens / 1000000) * costConfig.inputCostPerMillion +
    (outputTokens / 1000000) * costConfig.outputCostPerMillion
  );
};

const formatOrderLookupReply = orders => {
  if (!orders.length) {
    return 'Mình chưa tìm thấy đơn hàng phù hợp trong tài khoản của bạn. Bạn kiểm tra lại mã đơn nhé.';
  }

  const lines = orders.slice(0, 3).map(order => {
    const date = new Date(order.createdAt);
    const formattedDate = Number.isNaN(date.getTime())
      ? ''
      : new Intl.DateTimeFormat('vi-VN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          timeZone: 'Asia/Ho_Chi_Minh'
        }).format(date);
    const details = [
      order.statusLabel,
      order.paymentStatusLabel
    ].filter(Boolean);

    if (formattedDate) details.push(formattedDate);

    return `• **${order.orderNumber}** — ${details.join(' · ')}`;
  });

  return [
    orders.length > 1
      ? 'Các đơn hàng gần đây của bạn:'
      : 'Thông tin đơn hàng:',
    ...lines
  ].join('\n');
};

const SUPPORT_CONTACT_REPLY =
  'Bạn có thể nhấn "Chat với nhân viên" ở bên dưới khung chat để được hỗ trợ trực tiếp. Thông tin liên hệ được hiển thị trong mục "Liên hệ" ở cuối website.';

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

const extractMemoryTerms = value => [
  ...new Set(
    value
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(
        term =>
          normalizeForSearch(term).length >= 2 &&
          !MEMORY_STOP_WORDS.has(normalizeForSearch(term))
      )
  )
].slice(0, 6);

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
    categoryName: 'Váy & Đầm'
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

const formatMessageForMemory = message => {
  const products = Array.isArray(message.products)
    ? message.products.slice(0, MAX_PRODUCTS).map(product => ({
        id: product.id,
        name: product.name,
        slug: product.slug,
        categoryName: product.categoryName,
        brandName: product.brandName,
        minPrice: product.minPrice,
        maxPrice: product.maxPrice,
        colors: product.colors,
        sizes: product.sizes,
        description: String(product.description || '').slice(0, 500),
        sizeChart: product.sizeChart
      }))
    : [];
  const productContext =
    message.role === 'ASSISTANT' && products.length
      ? `\n[Sản phẩm từng được gợi ý; cần tra cứu lại dữ liệu hiện tại trước khi tư vấn: ${JSON.stringify(products)}]`
      : '';

  return `${message.role === 'ASSISTANT' ? 'Trợ lý' : 'Khách'}: ${message.content}${productContext}`;
};

const createAiService = ({
  repository,
  modelService,
  catalogService,
  orderLookupService = orderService,
  liveHandoffService = humanHandoffService,
  policyRetriever = retrievePolicyDocuments
}) => {
  const recordActivity = ({
    userId,
    conversationId,
    messageId,
    action,
    metadata = {}
  }) =>
    repository.createActivityLog({
      userId,
      conversationId,
      messageId,
      action,
      metadata
    });

  const searchProducts = async (args, messageContext = '') => {
    const filters = normalizeSearchArguments(args || {});
    if (!filters) return [];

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

  const searchPolicies = async args => {
    if (
      !args ||
      typeof args !== 'object' ||
      Array.isArray(args) ||
      typeof args.query !== 'string' ||
      !args.query.trim() ||
      args.query.trim().length > 500
    ) {
      return [];
    }

    return policyRetriever(args.query.trim(), MAX_POLICY_SOURCES);
  };

  const getPolicyDocuments = message => {
    const normalizedMessage = normalizeForSearch(message);
    const normalizedPattern = normalizeForSearch(
      POLICY_QUERY_PATTERN.source
    );

    if (!new RegExp(normalizedPattern, 'i').test(normalizedMessage)) {
      return [];
    }

    return policyRetriever(message, MAX_POLICY_SOURCES);
  };

  const findRelevantConversationMemory = async ({
    userId,
    conversationId,
    message
  }) => {
    if (!MEMORY_REFERENCE_PATTERN.test(message)) return '';

    const terms = extractMemoryTerms(message);
    if (!terms.length) return '';

    const searchTerms = [...new Set(
      terms.flatMap(term => [term, normalizeForSearch(term)])
    )];
    const candidates = await repository.findRelevantUserMessages({
      userId,
      terms: searchTerms,
      excludeConversationId: conversationId,
      take: 10
    });

    const rankedCandidates = candidates
      .map(candidate => ({
        candidate,
        score: [...new Set(terms.map(normalizeForSearch))].filter(term =>
          normalizeForSearch(candidate.content).includes(term)
        ).length
      }))
      .filter(result => result.score >= Math.min(2, terms.length))
      .sort((left, right) => right.score - left.score)
      .slice(0, MAX_RELEVANT_CONVERSATIONS);

    const contexts = await Promise.all(
      rankedCandidates.map(({ candidate }) =>
        repository.findRelevantMessageContext({
          conversationId: candidate.conversationId,
          messageId: candidate.id
        })
      )
    );

    return contexts
      .filter(messages => messages.length)
      .map(messages => messages.map(formatMessageForMemory).join('\n'))
      .join('\n\n')
      .slice(0, MAX_MEMORY_LENGTH);
  };

  const refreshConversationSummary = async ({
    conversationId,
    summary,
    summaryMessageCount
  }) => {
    if (
      typeof modelService.summarizeConversation !== 'function' ||
      typeof repository.countSentMessages !== 'function'
    ) {
      return;
    }

    const sentMessageCount =
      await repository.countSentMessages(conversationId);

    if (
      sentMessageCount - summaryMessageCount <
      SUMMARY_INTERVAL_MESSAGES
    ) {
      return;
    }

    const messages = await repository.findSentMessagesAfterOffset({
      conversationId,
      skip: summaryMessageCount,
      take: MAX_SUMMARY_MESSAGES
    });

    if (!messages.length) return;

    const nextSummary =
      await modelService.summarizeConversation({
        existingSummary: summary || '',
        messages
      });

    if (typeof nextSummary !== 'string' || !nextSummary.trim()) {
      throw new Error('AI returned an empty conversation summary.');
    }

    await repository.updateConversationSummary({
      conversationId,
      summary: nextSummary.trim().slice(0, MAX_MEMORY_LENGTH),
      messageCount: sentMessageCount
    });
  };

  const submitFeedback = async ({
    userId,
    conversationId,
    messageId,
    rating,
    comment
  }) => {
    if (!['UP', 'DOWN'].includes(rating)) {
      throw createError(400, 'Loại đánh giá không hợp lệ.');
    }

    if (
      typeof comment === 'string' &&
      comment.trim().length > MAX_FEEDBACK_COMMENT_LENGTH
    ) {
      throw createError(
        400,
        `Góp ý không được vượt quá ${MAX_FEEDBACK_COMMENT_LENGTH} ký tự.`
      );
    }

    const conversation =
      await repository.findConversationByIdAndUserId(
        conversationId,
        userId
      );

    if (!conversation) {
      throw createError(404, 'Không tìm thấy cuộc trò chuyện.');
    }

    const message =
      await repository.findAssistantMessageByIdAndConversationId(
        messageId,
        conversationId
      );

    if (!message) {
      throw createError(404, 'Không tìm thấy câu trả lời AI.');
    }

    const normalizedComment =
      typeof comment === 'string' && comment.trim()
        ? comment.trim()
        : null;

    return repository.submitFeedback({
      userId,
      conversationId,
      messageId,
      rating,
      comment: normalizedComment
    });
  };

  const requestHumanHandoff = async ({ userId, conversationId }) => {
    const conversation =
      await repository.findConversationByIdAndUserId(
        conversationId,
        userId
      );

    if (!conversation) {
      throw createError(404, 'Không tìm thấy cuộc trò chuyện.');
    }

    await recordActivity({
      userId,
      conversationId,
      action: 'HANDOFF_REQUESTED'
    });

    try {
      return await liveHandoffService.requestHandoff({
        userId
      });
    } catch (error) {
      try {
        await recordActivity({
          userId,
          conversationId,
          action: 'HANDOFF_FAILED',
          metadata: {
            errorCode: String(
              error.statusCode || error.code || 'HANDOFF_ERROR'
            ).slice(0, 40)
          }
        });
      } catch (logError) {
        console.error(
          '[AI] Handoff failure log could not be saved:',
          logError.message
        );
      }

      throw error;
    }
  };

  return {
    getAdminConversations: async ({
      page = 1,
      limit = 20,
      search = ''
    } = {}) => {
      if (typeof repository.findAdminConversations !== 'function') {
        throw createError(501, 'Không hỗ trợ tra cứu hội thoại AI.');
      }

      const normalizedPage = Number(page);
      const normalizedLimit = Number(limit);
      const normalizedSearch =
        typeof search === 'string' ? search.trim() : '';

      if (
        !Number.isInteger(normalizedPage) ||
        normalizedPage < 1 ||
        !Number.isInteger(normalizedLimit) ||
        normalizedLimit < 1 ||
        normalizedLimit > 100 ||
        normalizedSearch.length > 100
      ) {
        throw createError(400, 'Bộ lọc hội thoại AI không hợp lệ.');
      }

      const result = await repository.findAdminConversations({
        skip: (normalizedPage - 1) * normalizedLimit,
        take: normalizedLimit,
        search: normalizedSearch
      });

      return {
        items: result.items,
        pagination: {
          page: normalizedPage,
          limit: normalizedLimit,
          total: result.total,
          totalPages: Math.ceil(result.total / normalizedLimit)
        }
      };
    },

    getAdminConversationDetails: async conversationId => {
      if (typeof repository.findAdminConversationById !== 'function') {
        throw createError(501, 'Không hỗ trợ tra cứu hội thoại AI.');
      }

      const conversation =
        await repository.findAdminConversationById(
          conversationId,
          MAX_HISTORY_MESSAGES
        );

      if (!conversation) {
        throw createError(404, 'Không tìm thấy cuộc trò chuyện AI.');
      }

      return conversation;
    },

    getOperationsMetrics: async ({ from, to }) => {
      if (typeof repository.getMetricsLogs !== 'function') {
        throw createError(501, 'Không hỗ trợ thống kê hoạt động AI.');
      }

      const fromDate = from instanceof Date ? from : new Date(from);
      const toDate = to instanceof Date ? to : new Date(to);
      if (
        Number.isNaN(fromDate.getTime()) ||
        Number.isNaN(toDate.getTime()) ||
        fromDate > toDate
      ) {
        throw createError(400, 'Khoảng thời gian thống kê không hợp lệ.');
      }

      const logs =
        await repository.getMetricsLogs({
          from: fromDate,
          to: toDate
        });
      const countByAction = action =>
        logs.filter(log => log.action === action).length;
      const completed = logs.filter(
        log => log.action === 'MESSAGE_COMPLETED'
      );
      const failed = logs.filter(
        log => log.action === 'MESSAGE_FAILED'
      );
      const feedback = logs.filter(
        log => log.action === 'FEEDBACK_SUBMITTED'
      );
      const handoff = logs.filter(
        log => log.action === 'HANDOFF_REQUESTED'
      );
      const durations = [...completed, ...failed]
        .map(log => Number(log.metadata?.durationMs))
        .filter(Number.isFinite);
      const averageResponseTimeMs = durations.length
        ? Math.round(
            durations.reduce((total, value) => total + value, 0) /
              durations.length
          )
        : 0;
      const estimatedCostUsd = completed.reduce((total, log) => {
        const storedCost = Number(log.metadata?.estimatedCostUsd);
        return total + (
          Number.isFinite(storedCost)
            ? storedCost
            : 0
        );
      }, 0);
      const received = countByAction('MESSAGE_RECEIVED');
      const positiveFeedback = feedback.filter(
        log => log.metadata?.rating === 'UP'
      ).length;
      const negativeFeedback = feedback.length - positiveFeedback;
      const handoffRate = received
        ? Number((handoff.length / received).toFixed(4))
        : 0;

      return {
        period: {
          from: fromDate.toISOString(),
          to: toDate.toISOString()
        },
        totals: {
          messagesReceived: received,
          messagesCompleted: completed.length,
          messagesFailed: failed.length,
          handoffsRequested: handoff.length,
          feedbackSubmitted: feedback.length,
          positiveFeedback,
          negativeFeedback
        },
        rates: {
          successRate: received
            ? Number((completed.length / received).toFixed(4))
            : 0,
          handoffRate,
          positiveFeedbackRate: feedback.length
            ? Number((positiveFeedback / feedback.length).toFixed(4))
            : 0
        },
        averageResponseTimeMs,
        estimatedCostUsd: Number(estimatedCostUsd.toFixed(8))
      };
    },

    exportPrivacyData: async userId => {
      if (typeof repository.findPrivacyDataByUserId !== 'function') {
        throw createError(501, 'Không hỗ trợ xuất dữ liệu AI.');
      }

      const conversations =
        await repository.findPrivacyDataByUserId(userId);
      return {
        exportedAt: new Date().toISOString(),
        conversations
      };
    },

    deletePrivacyData: async userId => {
      if (typeof repository.deleteAiDataByUserId !== 'function') {
        throw createError(501, 'Không hỗ trợ xóa dữ liệu AI.');
      }

      return repository.deleteAiDataByUserId(userId);
    },

    getOrCreateConversation: async userId => {
      const conversation =
        await repository.findLatestConversationByUserId(userId);

      return conversation || repository.createConversation(userId);
    },

    createConversation: userId =>
      repository.createConversation(userId),

    submitFeedback,
    requestHumanHandoff,

    getMessages: async ({ userId, conversationId }) => {
      const conversation =
        await repository.findConversationByIdAndUserId(
          conversationId,
          userId
        );

      if (!conversation) {
        throw createError(404, 'Không tìm thấy cuộc trò chuyện.');
      }

      return repository.findMessagesByConversationId(
        conversationId,
        MAX_HISTORY_MESSAGES
      );
    },

    sendMessage: async ({ userId, conversationId, content }) => {
      if (typeof content !== 'string' || !content.trim()) {
        throw createError(400, 'Tin nhắn không được để trống.');
      }

      const normalizedContent = content.trim();
      if (normalizedContent.length > MAX_MESSAGE_LENGTH) {
        throw createError(
          400,
          `Tin nhắn không được vượt quá ${MAX_MESSAGE_LENGTH} ký tự.`
        );
      }

      const conversation =
        await repository.findConversationByIdAndUserId(
          conversationId,
          userId
        );

      if (!conversation) {
        throw createError(404, 'Không tìm thấy cuộc trò chuyện.');
      }

      if (typeof repository.getAiUsageCostSince === 'function') {
        const costConfig = getCostConfiguration();
        const startOfDay = new Date();
        startOfDay.setUTCHours(0, 0, 0, 0);
        const usageLogs =
          await repository.getAiUsageCostSince(startOfDay);
        const spentUsd = usageLogs.reduce((total, log) => {
          const metadata =
            log.metadata && typeof log.metadata === 'object'
              ? log.metadata
              : {};
          const storedCost = Number(metadata.estimatedCostUsd);

          return total + (
            Number.isFinite(storedCost)
              ? storedCost
              : estimateRequestCost(metadata.usage, costConfig)
          );
        }, 0);

        if (
          costConfig.dailyLimitUsd > 0 &&
          spentUsd >= costConfig.dailyLimitUsd
        ) {
          throw createError(
            429,
            'Dịch vụ trợ lý AI đã đạt giới hạn chi phí trong ngày. Vui lòng thử lại sau hoặc liên hệ nhân viên.'
          );
        }
      }

      const userMessage =
        await repository.createPendingUserMessage({
          conversationId,
          content: normalizedContent
        });

      const startedAt = Date.now();
      try {
        await recordActivity({
          userId,
          conversationId,
          messageId: userMessage.id,
          action: 'MESSAGE_RECEIVED',
          metadata: {
            characterCount: normalizedContent.length
          }
        });

        const [
          previousMessages,
          relevantMemory,
          policyDocuments
        ] = await Promise.all([
          repository.findRecentSentMessages({
            conversationId,
            before: userMessage.createdAt,
            take: MAX_CONTEXT_MESSAGES - 1
          }),
          findRelevantConversationMemory({
            userId,
            conversationId,
            message: normalizedContent
          }),
          getPolicyDocuments(normalizedContent)
        ]);

        const runLoggedTool = (action, callback) => async args => {
          const toolStartedAt = Date.now();
          try {
            const result = await callback(args);
            await recordActivity({
              userId,
              conversationId,
              messageId: userMessage.id,
              action,
              metadata: {
                success: true,
                resultCount: Array.isArray(result)
                  ? result.length
                  : 0,
                durationMs: Date.now() - toolStartedAt
              }
            });
            return result;
          } catch (error) {
            await recordActivity({
              userId,
              conversationId,
              messageId: userMessage.id,
              action,
              metadata: {
                success: false,
                errorCode: String(
                  error.statusCode || error.code || 'TOOL_ERROR'
                ).slice(0, 40),
                durationMs: Date.now() - toolStartedAt
              }
            });
            throw error;
          }
        };

        const policyToolResults = new Map();
        const searchPoliciesForTurn = async args => {
          const query =
            typeof args?.query === 'string' ? args.query.trim() : '';
          const cacheKey = normalizeForSearch(query);
          if (policyToolResults.has(cacheKey)) {
            return policyToolResults.get(cacheKey);
          }

          const documents = policyDocuments.length
            ? policyDocuments
            : await searchPolicies(args);
          policyToolResults.set(cacheKey, documents);
          return documents;
        };

        let orderLookupResults = null;
        const isSupportContactQuery =
          SUPPORT_CONTACT_QUERY_PATTERN.test(normalizedContent);
        const response = isSupportContactQuery
          ? {
              text: SUPPORT_CONTACT_REPLY,
              products: [],
              sources: [],
              usage: null
            }
          : await modelService.generateReply({
              history: [
                ...previousMessages.map(message => ({
                  role: message.role,
                  content: formatMessageForMemory(message)
                })),
                {
                  role: 'USER',
                  content: normalizedContent
                }
              ],
              conversationSummary: conversation.summary || '',
              relevantMemory,
              policyDocuments,
              searchProducts: runLoggedTool(
                'PRODUCT_SEARCH',
                args => searchProducts(args, normalizedContent)
              ),
              getProductDetails: runLoggedTool(
                'PRODUCT_DETAILS',
                getProductDetails
              ),
              lookupMyOrders: runLoggedTool(
                'ORDER_LOOKUP',
                async args => {
                  orderLookupResults =
                    await orderLookupService.lookupOrdersForAi(
                    userId,
                    args?.orderNumber
                    );
                  return orderLookupResults;
                }
              ),
              searchPolicies: runLoggedTool(
                'POLICY_LOOKUP',
                searchPoliciesForTurn
              )
            });

        if (
          typeof response?.text !== 'string' ||
          !response.text.trim()
        ) {
          throw createError(
            502,
            'AI không trả về câu trả lời hợp lệ. Vui lòng thử lại.'
          );
        }

        const products = Array.isArray(response.products)
          ? response.products.slice(0, MAX_PRODUCTS)
          : [];
        const sources = Array.isArray(response.sources)
          ? response.sources.slice(0, MAX_POLICY_SOURCES)
          : [];
        const isProductComparison = PRODUCT_COMPARISON_PATTERN.test(
          normalizedContent
        );
        const compactProductReply = isProductComparison
          ? response.text.trim()
          : stripRepeatedProductListLines(response.text, products);
        const hasExplicitSizeGuidance = products.some(product => {
          const descriptionHasSizeRange =
            /\b(?:XS|S|M|L|XL|XXL|XXXL)\b/i.test(
              product.description || ''
            ) &&
            /\b\d{2,3}\s*(?:-|–|~|đến|tới)\s*\d{2,3}\s*kg\b/i.test(
              product.description || ''
            );
          return (
            descriptionHasSizeRange ||
            Boolean(formatSizeChartForPrompt(product.sizeChart))
          );
        });
        const assistantText = Array.isArray(orderLookupResults)
          ? formatOrderLookupReply(orderLookupResults)
          : products.length > 0
            ? isProductComparison && products.length >= 2
              ? formatProductComparisonReply(products)
              : BODY_SIZE_QUERY_PATTERN.test(normalizedContent) &&
                !hasExplicitSizeGuidance
                ? 'Mình tìm thấy sản phẩm bên dưới, nhưng mô tả chưa có khoảng cân nặng theo size nên mình chưa thể khuyến nghị size chính xác. Bạn có thể xem các size đang bán trên thẻ hoặc hỏi nhân viên để được tư vấn.'
                : compactProductReply ||
                  'Mình tìm thấy một số mẫu phù hợp. Bạn xem thông tin từng sản phẩm ở các thẻ bên dưới nhé.'
            : response.text.trim();
        const costConfig = getCostConfiguration();
        const usage = response.usage || null;
        const estimatedCostUsd = estimateRequestCost(
          usage,
          costConfig
        );

        const assistantMessage =
          await repository.completeAssistantTurn({
            userMessageId: userMessage.id,
            conversationId,
            content: assistantText,
            products,
            sources,
            userId,
            metadata: {
              durationMs: Date.now() - startedAt,
              productCount: products.length,
              sourceCount: sources.length,
              usage: usage
                ? {
                    inputTokens: Number(usage.inputTokens) || 0,
                    outputTokens: Number(usage.outputTokens) || 0,
                    totalTokens: Number(usage.totalTokens) || 0
                  }
                : null,
              estimatedCostUsd
            }
          });

        try {
          await refreshConversationSummary({
            conversationId,
            summary: conversation.summary || '',
            summaryMessageCount:
              conversation.summaryMessageCount || 0
          });
        } catch (error) {
          console.error(
            '[AI] Conversation summary update failed:',
            error.message
          );
        }

        return {
          userMessage: {
            ...userMessage,
            status: 'SENT'
          },
          assistantMessage
        };
      } catch (error) {
        try {
          await repository.markMessageFailed(userMessage.id);
        } catch (statusError) {
          console.error(
            '[AI] Failed to mark message status:',
            statusError.message
          );
        }

        try {
          await recordActivity({
            userId,
            conversationId,
            messageId: userMessage.id,
            action: 'MESSAGE_FAILED',
            metadata: {
              errorCode: String(
                error.statusCode || error.code || 'AI_ERROR'
              ).slice(0, 40),
              durationMs: Date.now() - startedAt
            }
          });
        } catch (logError) {
          console.error(
            '[AI] Message failure log could not be saved:',
            logError.message
          );
        }

        if (error.statusCode) {
          throw error;
        }

        console.error('[AI] Message generation failed:', error.message);
        throw createError(
          502,
          'Không thể tạo câu trả lời lúc này. Vui lòng thử lại.'
        );
      }
    }
  };
};

module.exports = createAiService({
  repository: aiRepository,
  modelService: geminiService,
  catalogService: productService
});
module.exports.createAiService = createAiService;
module.exports.constants = {
  MAX_MESSAGE_LENGTH,
  MAX_CONTEXT_MESSAGES,
  MAX_HISTORY_MESSAGES,
  MAX_PRODUCTS,
  SUMMARY_INTERVAL_MESSAGES
};
