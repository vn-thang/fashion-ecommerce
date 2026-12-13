const MEMORY_REFERENCE_PATTERN =
  /lần trước|hôm trước|trước đó|hồi trước|lúc nãy|đã hỏi|đã xem|vừa hỏi|vừa nói|mẫu đó|sản phẩm đó|cái đó|như lần/i;
const POLICY_QUERY_PATTERN =
  /giao hàng|vận chuyển|ship|trả hàng|đổi trả|hoàn tiền|thanh toán|bảo mật|chính sách|phí giao|phí vận chuyển|thời hạn đổi|thời gian giao|hủy đơn|huỷ đơn/i;
const MEMORY_STOP_WORDS = new Set([
  'toi', 'minh', 'ban', 'shop', 'hom', 'truoc', 'do', 'cai',
  'mau', 'hoi', 'lan', 'nay', 'gio', 'giup', 'nhe', 'voi',
  'la', 'va', 'co', 'the', 'da', 'tung', 've', 'cho', 'cua',
  'nhu', 'ay', 'sau', 'luc', 'vua'
]);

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
const extractMemoryTerms = (value, normalizeForSearch) => [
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

const formatMessageForMemory = (message, maxProducts = 6) => {
  const products = Array.isArray(message.products)
    ? message.products.slice(0, maxProducts).map(product => ({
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
const createConversationContext = ({
  repository,
  modelService,
  policyRetriever,
  normalizeForSearch,
  maxPolicySources,
  maxRelevantConversations,
  maxMemoryLength,
  summaryIntervalMessages,
  maxSummaryMessages,
  maxProducts
}) => {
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

    return policyRetriever(args.query.trim(), maxPolicySources);
  };

  const getPolicyDocuments = message => {
    const normalizedMessage = normalizeForSearch(message);
    const normalizedPattern = normalizeForSearch(
      POLICY_QUERY_PATTERN.source
    );

    if (!new RegExp(normalizedPattern, 'i').test(normalizedMessage)) {
      return [];
    }

    return policyRetriever(message, maxPolicySources);
  };

  const findRelevantConversationMemory = async ({
    userId,
    conversationId,
    message
  }) => {
    if (!MEMORY_REFERENCE_PATTERN.test(message)) return '';

    const terms = extractMemoryTerms(message, normalizeForSearch);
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
      .slice(0, maxRelevantConversations);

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
      .map(messages => messages.map(message => formatMessageForMemory(message, maxProducts)).join('\n'))
      .join('\n\n')
      .slice(0, maxMemoryLength);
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
      summaryIntervalMessages
    ) {
      return;
    }

    const messages = await repository.findSentMessagesAfterOffset({
      conversationId,
      skip: summaryMessageCount,
      take: maxSummaryMessages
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
      summary: nextSummary.trim().slice(0, maxMemoryLength),
      messageCount: sentMessageCount
    });
  };
  return {
    searchPolicies,
    getPolicyDocuments,
    findRelevantConversationMemory,
    refreshConversationSummary,
    formatMessageForMemory: message => formatMessageForMemory(message, maxProducts)
  };
};

module.exports = {
  formatOrderLookupReply,
  createConversationContext
};
