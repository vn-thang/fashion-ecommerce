const aiRepository = require('./ai.repository');
const geminiService = require('./gemini.service');
const productService = require('../product/product.service');
const orderService = require('../order/order.service');
const { retrievePolicyDocuments } = require('./policyKnowledge');
const humanHandoffService = require('./handoff.service');

const MAX_MESSAGE_LENGTH = 2000;
const MAX_CONTEXT_MESSAGES = 12;
const MAX_HISTORY_MESSAGES = 50;
const MAX_POLICY_SOURCES = 3;
const MAX_RELEVANT_CONVERSATIONS = 2;
const MAX_MEMORY_LENGTH = 2500;
const SUMMARY_INTERVAL_MESSAGES = 12;
const MAX_SUMMARY_MESSAGES = 20;
const MAX_FEEDBACK_COMMENT_LENGTH = 1000;
const DEFAULT_DAILY_COST_LIMIT_USD = 5;
const DEFAULT_INPUT_COST_PER_MILLION = 0.15;
const DEFAULT_OUTPUT_COST_PER_MILLION = 0.60;
const SUPPORT_CONTACT_QUERY_PATTERN =
  /hotline|zalo|chat với nhân viên|nhân viên hỗ trợ|chăm sóc khách hàng|liên hệ.{0,50}(?:nhân viên|hỗ trợ)|(?:nhân viên|hỗ trợ).{0,50}liên hệ/i;
const SUPPORT_CONTACT_REPLY =
  'Bạn có thể nhấn "Chat với nhân viên" ở bên dưới khung chat để được hỗ trợ trực tiếp. Thông tin liên hệ được hiển thị trong mục "Liên hệ" ở cuối website.';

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

const {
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
} = require('./ai.product-tools');
const {
  formatOrderLookupReply,
  createConversationContext
} = require('./ai.conversation-context');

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
  const { searchProducts, getProductDetails } = createProductTools({
    catalogService,
    createError
  });
  const {
    searchPolicies,
    getPolicyDocuments,
    findRelevantConversationMemory,
    refreshConversationSummary,
    formatMessageForMemory
  } = createConversationContext({
    repository,
    modelService,
    policyRetriever,
    normalizeForSearch,
    maxPolicySources: MAX_POLICY_SOURCES,
    maxRelevantConversations: MAX_RELEVANT_CONVERSATIONS,
    maxMemoryLength: MAX_MEMORY_LENGTH,
    summaryIntervalMessages: SUMMARY_INTERVAL_MESSAGES,
    maxSummaryMessages: MAX_SUMMARY_MESSAGES,
    maxProducts: MAX_PRODUCTS
  });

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
            EXPLICIT_SIZE_LABEL_PATTERN.test(
              product.description || ''
            ) &&
            EXPLICIT_SIZE_RANGE_PATTERN.test(product.description || '');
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
