const assert = require('node:assert/strict');
const test = require('node:test');

const { createAiService } = require('../src/modules/ai/ai.service');

const createHarness = ({
  conversation = { id: 'conversation-1', userId: 'user-1' },
  previousMessages = [],
  modelReply = { text: 'Xin chào!', products: [] },
  modelError = null,
  catalogProducts = [],
  catalogResultsForQuery = null,
  policyRetriever = undefined,
  relevantMessages = [],
  relevantContext = [],
  orderResults = []
} = {}) => {
  const calls = {
    history: null,
    searchArgs: null,
    catalogQueries: [],
    relevantMemory: null,
    searchedTerms: null,
    retrievedPolicies: null,
    policyContext: null,
    failedMessageIds: [],
    pendingMessage: null,
    activityLogs: [],
    modelCalls: 0,
    feedback: null,
    handoff: null,
    orderLookup: null
  };
  let nextMessageId = 0;

  const repository = {
    findLatestConversationByUserId: async () => conversation,
    createConversation: async userId => ({
      id: 'conversation-new',
      userId
    }),
    findConversationByIdAndUserId: async (id, userId) =>
      id === conversation?.id && userId === conversation?.userId
        ? conversation
        : null,
    findMessagesByConversationId: async () => [],
    findRecentSentMessages: async () => previousMessages,
    findRecentSentMessagesByConversationId: async (id, take) => {
      calls.handoffContext = { id, take };
      return previousMessages.slice(-take);
    },
    findAssistantMessageByIdAndConversationId: async (
      messageId,
      conversationId
    ) =>
      messageId === 'assistant-message-1' &&
      conversationId === conversation?.id
        ? { id: messageId, role: 'ASSISTANT', status: 'SENT' }
        : null,
    createActivityLog: async activity => {
      calls.activityLogs.push(activity);
      return activity;
    },
    submitFeedback: async feedback => {
      calls.feedback = feedback;
      await repository.createActivityLog({
        ...feedback,
        action: 'FEEDBACK_SUBMITTED',
        metadata: {
          rating: feedback.rating,
          commentProvided: Boolean(feedback.comment)
        }
      });
      return {
        rating: feedback.rating,
        comment: feedback.comment,
        createdAt: new Date('2026-01-01T00:00:00.000Z')
      };
    },
    findRelevantUserMessages: async query => {
      calls.searchedTerms = query.terms;
      return relevantMessages;
    },
    findRelevantMessageContext: async () => relevantContext,
    createPendingUserMessage: async ({ conversationId, content }) => {
      calls.pendingMessage = {
        id: `message-${++nextMessageId}`,
        conversationId,
        role: 'USER',
        content,
        status: 'PENDING',
        createdAt: new Date('2026-01-01T00:00:00.000Z')
      };
      return calls.pendingMessage;
    },
    completeAssistantTurn: async data => {
      calls.savedAssistantMessage = data;
      const assistantMessage = {
        id: 'assistant-message-1',
        conversationId: data.conversationId,
        role: 'ASSISTANT',
        content: data.content,
        products: data.products,
        sources: data.sources,
        status: 'SENT'
      };
      calls.activityLogs.push({
        userId: data.userId,
        conversationId: data.conversationId,
        messageId: assistantMessage.id,
        action: 'MESSAGE_COMPLETED',
        metadata: data.metadata
      });
      return assistantMessage;
    },
    markMessageFailed: async messageId => {
      calls.failedMessageIds.push(messageId);
    }
  };

  const service = createAiService({
    repository,
    modelService: {
      generateReply: async ({
        history,
        searchProducts,
        getProductDetails,
        lookupMyOrders,
        searchPolicies,
        relevantMemory,
        policyDocuments
      }) => {
        calls.modelCalls += 1;
        calls.history = history;
        calls.relevantMemory = relevantMemory;
        calls.policyContext = policyDocuments;
        if (modelError) throw modelError;

        if (modelReply.invokeSearch) {
          const products = await searchProducts(modelReply.searchArgs);
          calls.searchArgs = modelReply.searchArgs;
          return {
            text: modelReply.text,
            products
          };
        }

        if (modelReply.invokeDetails) {
          const products = await getProductDetails(
            modelReply.detailArgs
          );
          return {
            text: modelReply.text,
            products
          };
        }

        if (modelReply.invokeOrderLookup) {
          const orders = await lookupMyOrders(modelReply.orderArgs || {});
          return {
            text: modelReply.text,
            products: [],
            sources: [],
            orders
          };
        }

        if (modelReply.invokePolicies) {
          const sources = await searchPolicies(modelReply.policyArgs);
          calls.retrievedPolicies = sources;
          return {
            text: modelReply.text,
            products: [],
            sources
          };
        }

        return modelReply;
      }
    },
    orderLookupService: {
      lookupOrdersForAi: async (userId, orderNumber) => {
        calls.orderLookup = { userId, orderNumber };
        return orderResults;
      }
    },
    liveHandoffService: {
      requestHandoff: async data => {
        calls.handoff = data;
        return {
          conversationId: 'live-conversation-1',
          notificationSent: true
        };
      }
    },
    catalogService: {
      getProductsClient: async query => {
        calls.catalogQuery = query;
        calls.catalogQueries.push(query);
        return {
          products: catalogResultsForQuery
            ? catalogResultsForQuery(query)
            : catalogProducts
        };
      },
      getProductBySlugClient: async slug => ({
        id: 'product-detail-1',
        name: 'Áo sơ mi xanh',
        slug,
        description: 'Áo sơ mi dáng suông.',
        sizeChart: {
          S: { minWeightKg: 42, maxWeightKg: 48 }
        },
        rating: 4.5,
        reviewCount: 8,
        brand: { name: 'FashionHub' },
        category: { name: 'Áo sơ mi' },
        images: [{ imageUrl: 'https://example.test/detail.jpg' }],
        variants: [
          {
            color: 'Xanh',
            size: 'M',
            price: 400000,
            stockQuantity: 2,
            isFlashSale: false
          },
          {
            color: 'Xanh',
            size: 'XS',
            price: 250000,
            stockQuantity: 0,
            isFlashSale: false
          },
          {
            color: 'Xanh',
            size: 'L',
            price: 450000,
            stockQuantity: 1,
            isFlashSale: false
          }
        ]
      })
    },
    ...(policyRetriever && { policyRetriever })
  });

  return { service, calls };
};

test('conversation history is scoped to the owning customer', async () => {
  const { service, calls } = createHarness();

  await assert.rejects(
    service.sendMessage({
      userId: 'another-user',
      conversationId: 'conversation-1',
      content: 'Tìm áo sơ mi'
    }),
    error => error.statusCode === 404
  );

  assert.equal(calls.pendingMessage, null);
});

test('sendMessage passes recent history and persists the assistant reply', async () => {
  const { service, calls } = createHarness({
    previousMessages: [
      { role: 'USER', content: 'Tôi tìm áo sơ mi' },
      { role: 'ASSISTANT', content: 'Bạn thích màu nào?' }
    ],
    modelReply: { text: 'Mình tìm thấy vài mẫu phù hợp.', products: [] }
  });

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Màu trắng'
  });

  assert.deepEqual(
    calls.history.map(message => message.content),
    ['Khách: Tôi tìm áo sơ mi', 'Trợ lý: Bạn thích màu nào?', 'Màu trắng']
  );
  assert.equal(result.userMessage.status, 'SENT');
  assert.equal(result.assistantMessage.content, 'Mình tìm thấy vài mẫu phù hợp.');
  assert.ok(calls.activityLogs.some(log => log.action === 'MESSAGE_RECEIVED'));
  assert.ok(calls.activityLogs.some(log => log.action === 'MESSAGE_COMPLETED'));
});

test('support contact questions point to live chat and website contact channels', async () => {
  const { service, calls } = createHarness();

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Làm sao liên hệ trực tiếp với nhân viên hỗ trợ?'
  });

  assert.match(result.assistantMessage.content, /Chat với nhân viên/);
  assert.match(result.assistantMessage.content, /Hotline và Zalo/);
  assert.match(result.assistantMessage.content, /mục \*\*Liên hệ\*\* ở cuối website/);
  assert.equal(calls.modelCalls, 0);
});

test('product tool queries only in-stock items and returns safe product cards', async () => {
  const { service, calls } = createHarness({
    modelReply: {
      invokeSearch: true,
      searchArgs: {
        search: 'áo sơ mi',
        categoryName: 'Áo sơ mi',
        brandName: 'FashionHub',
        maxPrice: 500000
      },
      text: '1. Áo sơ mi trắng (FashionHub) - Mẫu đẹp, giá rẻ. 2. Áo sơ mi đen (Shop) - Phong cách trẻ.'
    },
    catalogProducts: [
      {
        id: 'product-1',
        name: 'Áo sơ mi trắng',
        slug: 'ao-so-mi-trang',
        thumbnailUrl: null,
        images: [{ imageUrl: 'https://example.test/image.jpg' }],
        brand: { name: 'FashionHub' },
        minPrice: 350000,
        maxPrice: 450000,
        isFlashSale: false,
        variants: [
          {
            color: 'Trắng',
            size: 'M',
            stockQuantity: 3
          },
          {
            color: 'Đen',
            size: 'L',
            stockQuantity: 0
          }
        ],
        description: 'Không nên gửi trường không cần thiết cho LLM.'
      },
      {
        id: 'product-out-of-stock',
        name: 'Áo sơ mi đen',
        slug: 'ao-so-mi-den',
        variants: [{ color: 'Đen', size: 'M', stockQuantity: 0 }]
      }
    ]
  });

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Tìm áo sơ mi trắng dưới 500 nghìn'
  });

  assert.equal(calls.catalogQuery.inStockOnly, true);
  assert.equal(calls.catalogQuery.limit, 6);
  assert.equal(calls.catalogQuery.maxPrice, 500000);
  assert.equal(calls.catalogQuery.categoryName, 'Áo sơ mi');
  assert.equal(calls.catalogQuery.brandName, 'FashionHub');
  assert.deepEqual(result.assistantMessage.products[0].colors, ['Trắng']);
  assert.equal(
    result.assistantMessage.products[0].thumbnailUrl,
    'https://example.test/image.jpg'
  );
  assert.equal(
    result.assistantMessage.products[0].description,
    'Không nên gửi trường không cần thiết cho LLM.'
  );
  assert.equal(result.assistantMessage.products.length, 1);
  assert.equal(
    result.assistantMessage.content,
    'Mình tìm thấy một số mẫu phù hợp. Bạn xem thông tin từng sản phẩm ở các thẻ bên dưới nhé.'
  );
  assert.doesNotMatch(result.assistantMessage.content, /Áo sơ mi trắng/);
});

test('female product requests stay in the women category even if the model asks for mens shirts', async () => {
  const { service, calls } = createHarness({
    modelReply: {
      invokeSearch: true,
      searchArgs: {
        search: 'áo sơ mi nam',
        categoryName: 'Áo sơ mi nam'
      },
      text: 'Mình tìm thấy một mẫu áo phù hợp.'
    },
    catalogResultsForQuery: query => [
      {
        id: query.categoryName === 'Thời trang nữ' ? 'shirt-women' : 'shirt-men',
        name: query.categoryName === 'Thời trang nữ'
          ? 'Áo sơ mi nữ'
          : 'Áo sơ mi nam',
        slug: 'shirt',
        category: { name: 'Áo sơ mi' },
        variants: [{ color: 'Trắng', size: 'M', stockQuantity: 2 }]
      }
    ]
  });

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Tìm áo sơ mi cho nữ'
  });

  assert.equal(calls.catalogQuery.categoryName, 'Thời trang nữ');
  assert.equal(calls.catalogQuery.search, 'áo sơ mi');
  assert.deepEqual(
    result.assistantMessage.products.map(product => product.name),
    ['Áo sơ mi nữ']
  );
});

test('occasion search broadening preserves an explicitly requested gender category', async () => {
  const { service, calls } = createHarness({
    modelReply: {
      invokeSearch: true,
      searchArgs: {
        search: 'đầm dự tiệc nữ',
        categoryName: 'Váy & Đầm'
      },
      text: 'Mình tìm thấy một mẫu phù hợp.'
    },
    catalogResultsForQuery: query => [
      {
        id: query.categoryName === 'Thời trang nữ' ? 'dress-women' : 'dress-men',
        name: query.categoryName === 'Thời trang nữ'
          ? 'Đầm dự tiệc nữ'
          : 'Đầm dự tiệc nam',
        slug: 'dress',
        category: { name: 'Đầm' },
        variants: [{ color: 'Đen', size: 'M', stockQuantity: 2 }]
      }
    ]
  });

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Tìm đầm dự tiệc cho nữ'
  });

  assert.equal(calls.catalogQueries.length, 2);
  assert.ok(calls.catalogQueries.every(
    query => query.categoryName === 'Thời trang nữ'
  ));
  assert.deepEqual(
    result.assistantMessage.products.map(product => product.name),
    ['Đầm dự tiệc nữ']
  );
});

test('product search does not query the catalog without a valid filter', async () => {
  const { service, calls } = createHarness({
    modelReply: {
      invokeSearch: true,
      searchArgs: { search: '   ', minPrice: -1 },
      text: 'Không tìm thấy mẫu phù hợp.'
    }
  });

  await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Xin chào'
  });

  assert.deepEqual(calls.catalogQueries, []);
});

test('product response cleanup removes repeated product lines but preserves outfit advice', async () => {
  const { service } = createHarness({
    modelReply: {
      invokeSearch: true,
      searchArgs: { search: 'áo sơ mi trắng' },
      text: [
        '1. **Áo sơ mi trắng** - Mẫu phù hợp.',
        '1. Phối cùng quần âu để tạo vẻ chỉn chu.',
        '2. Thêm thắt lưng tối giản để hoàn thiện trang phục.'
      ].join('\n')
    },
    catalogProducts: [{
      id: 'shirt-white',
      name: 'Áo sơ mi trắng',
      slug: 'ao-so-mi-trang',
      variants: [{
        color: 'Trắng',
        size: 'M',
        price: 500000,
        stockQuantity: 2
      }]
    }]
  });

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Tìm áo sơ mi trắng và gợi ý phối đồ'
  });

  assert.doesNotMatch(result.assistantMessage.content, /Áo sơ mi trắng/);
  assert.match(result.assistantMessage.content, /Phối cùng quần âu/);
  assert.match(result.assistantMessage.content, /thắt lưng tối giản/);
});

test('occasion-based dress search broadens to related available styles without dropping hard filters', async () => {
  const dressProducts = [
    {
      id: 'dress-satin',
      name: 'Đầm Hai Dây Satin Dự Tiệc',
      slug: 'dam-hai-day-satin-du-tiec',
      variants: [{ color: 'Đen', size: 'M', price: 1290000, stockQuantity: 2 }]
    },
    {
      id: 'dress-floral',
      name: 'Đầm Hoa Nhí Dáng Dài',
      slug: 'dam-hoa-nhi-dang-dai',
      variants: [{ color: 'Đen', size: 'M', price: 899000, stockQuantity: 2 }]
    },
    {
      id: 'dress-body',
      name: 'Đầm Body Knit Thanh Lịch',
      slug: 'dam-body-knit-thanh-lich',
      variants: [{ color: 'Đen', size: 'M', price: 799000, stockQuantity: 2 }]
    },
    {
      id: 'skirt-midi',
      name: 'Váy Midi Xếp Ly',
      slug: 'vay-midi-xep-ly',
      variants: [{ color: 'Đen', size: 'M', price: 899000, stockQuantity: 2 }]
    },
    {
      id: 'dress-casual',
      name: 'Đầm Suông Cotton Casual',
      slug: 'dam-suong-cotton-casual',
      variants: [{ color: 'Đen', size: 'M', price: 699000, stockQuantity: 2 }]
    }
  ];
  const { service, calls } = createHarness({
    modelReply: {
      invokeSearch: true,
      searchArgs: {
        search: 'đầm dự tiệc',
        categoryName: 'Váy đầm nữ',
        color: 'Đen',
        minPrice: 600000,
        maxPrice: 1300000
      },
      text: 'Mình tìm thấy một số mẫu phù hợp.'
    },
    catalogResultsForQuery: query =>
      query.search === 'đầm dự tiệc'
        ? [dressProducts[0]]
        : dressProducts
  });

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Tìm đầm dự tiệc màu đen dưới 1.300.000đ'
  });

  assert.equal(calls.catalogQueries.length, 2);
  assert.equal(calls.catalogQueries[0].search, 'đầm dự tiệc');
  assert.equal(calls.catalogQueries[0].categoryName, 'Váy & Đầm');
  assert.equal(calls.catalogQueries[1].search, undefined);
  assert.equal(calls.catalogQueries[1].categoryName, 'Váy & Đầm');
  for (const query of calls.catalogQueries) {
    assert.equal(query.color, 'Đen');
    assert.equal(query.minPrice, 600000);
    assert.equal(query.maxPrice, 1300000);
    assert.equal(query.inStockOnly, true);
  }
  assert.deepEqual(
    result.assistantMessage.products.map(product => product.name),
    [
      'Đầm Hai Dây Satin Dự Tiệc',
      'Đầm Body Knit Thanh Lịch',
      'Váy Midi Xếp Ly',
      'Đầm Hoa Nhí Dáng Dài',
      'Đầm Suông Cotton Casual'
    ]
  );
});

test('dress recommendations rank occasion suitability even when the model uses only a category filter', async () => {
  const { service, calls } = createHarness({
    modelReply: {
      invokeSearch: true,
      searchArgs: { categoryName: 'Váy & Đầm' },
      text: 'Mình tìm thấy các mẫu phù hợp.'
    },
    catalogProducts: [
      {
        id: 'dress-casual',
        name: 'Đầm Suông Cotton Casual',
        slug: 'dam-suong-cotton-casual',
        variants: [{ color: 'Đen', size: 'M', price: 699000, stockQuantity: 2 }]
      },
      {
        id: 'dress-satin',
        name: 'Đầm Hai Dây Satin Dự Tiệc',
        slug: 'dam-hai-day-satin-du-tiec',
        variants: [{ color: 'Đen', size: 'M', price: 1290000, stockQuantity: 2 }]
      },
      {
        id: 'dress-blazer',
        name: 'Đầm Blazer Dáng Suông',
        slug: 'dam-blazer-dang-suong',
        variants: [{ color: 'Đen', size: 'M', price: 1190000, stockQuantity: 2 }]
      }
    ]
  });

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Tìm giúp tôi đầm dự tiệc'
  });

  assert.equal(calls.catalogQueries.length, 1);
  assert.equal(result.assistantMessage.products[0].name, 'Đầm Hai Dây Satin Dự Tiệc');
  assert.notEqual(result.assistantMessage.products[0].name, 'Đầm Suông Cotton Casual');
});

test('product comparison extracts concise facts from structured descriptions', async () => {
  const { service } = createHarness({
    modelReply: {
      invokeSearch: true,
      searchArgs: { search: 'đầm dự tiệc' },
      text: 'Cả hai mẫu có màu sắc cơ bản. Bạn cần tư vấn thêm về size không?'
    },
    catalogProducts: [
      {
        id: 'dress-satin',
        name: 'Đầm Hai Dây Satin Dự Tiệc',
        slug: 'dam-hai-day-satin-du-tiec',
        description: `1. Thông tin sản phẩm:
* Chất liệu: Satin polyester, bề mặt mịn và có độ bóng nhẹ
* Form: Slim Fit
* Màu sắc: Đen, Trắng, Đỏ
* Kiểu dáng: Đầm hai dây dáng dài
* Công dụng: Dự tiệc, hẹn hò, sự kiện

3. Hướng dẫn bảo quản:
* Nên giặt tay bằng nước lạnh.
* Không sử dụng thuốc tẩy.`,
        variants: [
          { color: 'Đen', size: 'S', price: 1290000, stockQuantity: 2 },
          { color: 'Đen', size: 'M', price: 1320000, stockQuantity: 2 }
        ]
      },
      {
        id: 'dress-blazer',
        name: 'Đầm Blazer Dáng Suông',
        slug: 'dam-blazer-dang-suong',
        description: `1. Thông tin sản phẩm:
* Chất liệu: Polyester pha viscose, mềm và giữ phom
* Form: Relaxed Fit
* Màu sắc: Đen, Trắng, Navy
* Kiểu dáng: Đầm blazer dáng suông
* Công dụng: Đi làm, công sở, gặp gỡ, dự sự kiện

3. Hướng dẫn bảo quản:
* Khuyến khích giặt khô hoặc giặt tay nhẹ nhàng.
* Không sử dụng thuốc tẩy.`,
        variants: [
          { color: 'Đen', size: 'S', price: 1190000, stockQuantity: 2 },
          { color: 'Đen', size: 'M', price: 1220000, stockQuantity: 2 }
        ]
      }
    ]
  });

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'So sánh đầm dự tiệc và đầm blazer'
  });

  assert.match(result.assistantMessage.content, /Satin polyester/);
  assert.match(result.assistantMessage.content, /Slim Fit/);
  assert.match(result.assistantMessage.content, /Đầm hai dây dáng dài/);
  assert.match(result.assistantMessage.content, /Polyester pha viscose/);
  assert.match(result.assistantMessage.content, /Relaxed Fit/);
  assert.match(result.assistantMessage.content, /Đầm blazer dáng suông/);
  assert.match(result.assistantMessage.content, /1\.290\.000 ₫–1\.320\.000 ₫/);
  assert.match(result.assistantMessage.content, /1\.190\.000 ₫–1\.220\.000 ₫/);
  assert.match(result.assistantMessage.content, /mẫu thứ hai thấp hơn 100\.000 ₫/);
  assert.doesNotMatch(result.assistantMessage.content, /Hướng dẫn bảo quản/);
  assert.doesNotMatch(result.assistantMessage.content, /Catalog chưa nêu đủ/);
  assert.doesNotMatch(
    result.assistantMessage.content,
    /có Đầm Hai Dây Satin Dự Tiệc/
  );
  assert.doesNotMatch(result.assistantMessage.content, /Cả hai mẫu có màu sắc cơ bản/);
  assert.equal(result.assistantMessage.products.length, 2);
});

test('body-weight size advice follows explicit product description and omits repeated product lists', async () => {
  const { service } = createHarness({
    modelReply: {
      invokeSearch: true,
      searchArgs: { categoryName: 'Váy đầm nữ' },
      text: 'Theo mô tả, size S phù hợp với khoảng 42–48kg. Với 45kg, bạn có thể tham khảo size S.\n\n1. **Đầm chữ A** - mẫu phù hợp.\n2. **Đầm Linen** - mẫu khác.'
    },
    catalogProducts: [{
      id: 'dress-1',
      name: 'Đầm chữ A',
      slug: 'dam-chu-a',
      description: 'Size S phù hợp với cân nặng 42 - 48kg.',
      variants: [{
        color: 'Xanh',
        size: 'S',
        price: 500000,
        stockQuantity: 3
      }]
    }]
  });

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Tìm váy phù hợp cho người nặng 45kg'
  });

  assert.match(
    result.assistantMessage.content,
    /Theo mô tả, size S phù hợp với khoảng 42–48kg/
  );
  assert.doesNotMatch(result.assistantMessage.content, /1\. \*\*Đầm chữ A\*\*/);
  assert.match(result.assistantMessage.content, /Đầm Linen/);
});

test('body-height size advice follows explicit height ranges in product descriptions', async () => {
  const { service } = createHarness({
    modelReply: {
      invokeSearch: true,
      searchArgs: { search: 'váy chữ A' },
      text: 'Theo mô tả, size S phù hợp chiều cao 150–158cm; bạn có thể tham khảo size này.'
    },
    catalogProducts: [{
      id: 'dress-height-size',
      name: 'Đầm chữ A',
      slug: 'dam-chu-a',
      description: 'Size S phù hợp chiều cao 150–158cm.',
      variants: [{
        color: 'Xanh',
        size: 'S',
        price: 500000,
        stockQuantity: 3
      }]
    }]
  });

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Tôi cao 155cm thì chọn size nào?'
  });

  assert.match(result.assistantMessage.content, /size S phù hợp chiều cao 150–158cm/);
  assert.doesNotMatch(result.assistantMessage.content, /mô tả chưa có khoảng cân nặng theo size/);
});

test('AI does not recommend a size by weight when product descriptions lack a size range', async () => {
  const { service } = createHarness({
    modelReply: {
      invokeSearch: true,
      searchArgs: { search: 'váy chữ A' },
      text: 'Bạn chắc chắn mặc size S. 1. Váy chữ A.'
    },
    catalogProducts: [{
      id: 'dress-1',
      name: 'Đầm chữ A',
      slug: 'dam-chu-a',
      description: 'Đầm chữ A dáng suông.',
      variants: [{
        color: 'Xanh',
        size: 'S',
        price: 500000,
        stockQuantity: 3
      }]
    }]
  });

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Tôi nặng 45kg thì chọn size nào?'
  });

  assert.match(result.assistantMessage.content, /mô tả chưa có khoảng cân nặng theo size/);
  assert.doesNotMatch(result.assistantMessage.content, /chắc chắn mặc size S/i);
});

test('AI uses structured size chart data when the description has no size ranges', async () => {
  const { service } = createHarness({
    modelReply: {
      invokeSearch: true,
      searchArgs: { search: 'váy chữ A' },
      text: 'Theo bảng size của mẫu, khoảng cân nặng 45kg thuộc size S; đây là gợi ý tham khảo.'
    },
    catalogProducts: [{
      id: 'dress-size-chart',
      name: 'Váy Chữ A Denim',
      slug: 'vay-chu-a-denim',
      description: 'Váy chữ A denim, thiết kế trẻ trung.',
      sizeChart: {
        S: { minWeightKg: 42, maxWeightKg: 48 },
        M: { minWeightKg: 48, maxWeightKg: 55 }
      },
      variants: [{
        color: 'Xanh',
        size: 'S',
        price: 799000,
        stockQuantity: 2
      }]
    }]
  });

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Tôi nặng 45kg thì chọn size nào?'
  });

  assert.match(result.assistantMessage.content, /size S/);
  assert.doesNotMatch(result.assistantMessage.content, /mô tả chưa có khoảng cân nặng/);
  assert.deepEqual(result.assistantMessage.products[0].sizeChart, {
    S: { minWeightKg: 42, maxWeightKg: 48 },
    M: { minWeightKg: 48, maxWeightKg: 55 }
  });
});

test('product detail tool returns current variants and availability', async () => {
  const { service } = createHarness({
    modelReply: {
      invokeDetails: true,
      detailArgs: { slug: 'ao-so-mi-xanh' },
      text: 'Áo có size M còn hàng.'
    }
  });

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Size M mẫu áo đó còn không?'
  });

  assert.equal(
    result.assistantMessage.products[0].description,
    'Áo sơ mi dáng suông.'
  );
  assert.equal(
    result.assistantMessage.products[0].variants[0].availableQuantity,
    2
  );
  assert.equal(result.assistantMessage.products[0].minPrice, 400000);
  assert.equal(result.assistantMessage.products[0].maxPrice, 450000);
  assert.deepEqual(result.assistantMessage.products[0].sizeChart, {
    S: { minWeightKg: 42, maxWeightKg: 48 }
  });
  assert.equal(
    result.assistantMessage.products[0].variants.find(
      variant => variant.size === 'XS'
    ).inStock,
    false
  );
});

test('previous conversation context is retrieved only for the same user and explicit references', async () => {
  const { service, calls } = createHarness({
    relevantMessages: [
      {
        id: 'old-user-message',
        conversationId: 'old-conversation',
        content: 'Tôi muốn áo sơ mi xanh'
      }
    ],
    relevantContext: [
      { role: 'USER', content: 'Tôi muốn áo sơ mi xanh' },
      {
        role: 'ASSISTANT',
        content: 'Bạn đã xem mẫu áo dáng suông.',
        products: [
          {
            id: 'product-old',
            name: 'Áo sơ mi xanh',
            slug: 'ao-so-mi-xanh'
          }
        ]
      }
    ]
  });

  await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Lần trước tôi hỏi áo sơ mi xanh, mẫu nào vậy?'
  });

  assert.ok(calls.searchedTerms.includes('áo'));
  assert.match(calls.relevantMemory, /ao-so-mi-xanh/);
  assert.match(calls.relevantMemory, /Áo sơ mi xanh/);
});

test('policy retrieval results are returned as cited assistant sources', async () => {
  let retrievalCount = 0;
  const document = {
    id: 'delivery-window',
    title: 'Thời gian giao hàng',
    url: '/shipping-policy',
    content: 'Khu vực tỉnh dự kiến giao trong 2-5 ngày làm việc.'
  };
  const { service, calls } = createHarness({
    policyRetriever: () => {
      retrievalCount += 1;
      return [document];
    },
    modelReply: {
      invokePolicies: true,
      policyArgs: { query: 'Thời gian giao hàng khu vực tỉnh' },
      text: 'Các tỉnh thường nhận trong 2 - 5 ngày làm việc.',
      sources: []
    }
  });

  const result = await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Tỉnh khác thì giao hàng bao lâu?'
  });

  assert.ok(calls.retrievedPolicies.length > 0);
  assert.ok(calls.policyContext.length > 0);
  assert.equal(
    result.assistantMessage.sources[0].url,
    '/shipping-policy'
  );
  assert.equal(retrievalCount, 1);
});

test('order lookup passes only the authenticated customer ID to the order service', async () => {
  const { service, calls } = createHarness({
    modelReply: {
      invokeOrderLookup: true,
      orderArgs: { orderNumber: 'FH-2026-001' },
      text: 'Đơn hàng đang được giao.'
    },
    orderResults: [
      {
        orderNumber: 'ORD-1003',
        statusLabel: 'Đã hủy',
        paymentStatusLabel: 'Đã hủy thanh toán',
        createdAt: '2026-09-04T17:00:00.000Z'
      },
      {
        orderNumber: 'ORD-1002',
        statusLabel: 'Đã giao',
        paymentStatusLabel: 'Đã thanh toán',
        createdAt: '2026-09-03T17:00:00.000Z'
      },
      {
        orderNumber: 'ORD-1001',
        statusLabel: 'Đã giao',
        paymentStatusLabel: 'Đã thanh toán',
        createdAt: '2026-09-02T17:00:00.000Z'
      }
    ]
  });

  await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Đơn FH-2026-001 đang thế nào?'
  });

  assert.deepEqual(calls.orderLookup, {
    userId: 'user-1',
    orderNumber: 'FH-2026-001'
  });
  assert.equal(
    calls.savedAssistantMessage.content,
    [
      'Các đơn hàng gần đây của bạn:',
      '• **ORD-1003** — Đã hủy · Đã hủy thanh toán · 05/09/2026',
      '• **ORD-1002** — Đã giao · Đã thanh toán · 04/09/2026',
      '• **ORD-1001** — Đã giao · Đã thanh toán · 03/09/2026'
    ].join('\n')
  );
  assert.ok(calls.activityLogs.some(log => log.action === 'ORDER_LOOKUP'));
});

test('feedback is limited to owned sent assistant messages and logged', async () => {
  const { service, calls } = createHarness();

  const feedback = await service.submitFeedback({
    userId: 'user-1',
    conversationId: 'conversation-1',
    messageId: 'assistant-message-1',
    rating: 'DOWN',
    comment: 'Thông tin chưa đủ.'
  });

  assert.equal(feedback.rating, 'DOWN');
  assert.equal(calls.feedback.userId, 'user-1');
  assert.ok(calls.activityLogs.some(log => log.action === 'FEEDBACK_SUBMITTED'));

  await assert.rejects(
    service.submitFeedback({
      userId: 'another-user',
      conversationId: 'conversation-1',
      messageId: 'assistant-message-1',
      rating: 'UP'
    }),
    error => error.statusCode === 404
  );
});

test('human handoff opens live chat without sending AI conversation content', async () => {
  const { service, calls } = createHarness({
    previousMessages: [
      { role: 'USER', content: 'Tôi cần kiểm tra đơn hàng.' },
      { role: 'ASSISTANT', content: 'Mình có thể kiểm tra giúp.' }
    ]
  });

  const result = await service.requestHumanHandoff({
    userId: 'user-1',
    conversationId: 'conversation-1'
  });

  assert.equal(result.conversationId, 'live-conversation-1');
  assert.deepEqual(calls.handoff, { userId: 'user-1' });
  assert.equal(calls.handoffContext, undefined);
  assert.ok(calls.activityLogs.some(log => log.action === 'HANDOFF_REQUESTED'));
});

test('long conversations are summarized and the summary is stored for future turns', async () => {
  const summaryUpdates = [];
  let receivedSummary;
  const conversation = {
    id: 'conversation-1',
    userId: 'user-1',
    summary: '',
    summaryMessageCount: 0
  };
  const repository = {
    findConversationByIdAndUserId: async () => conversation,
    createActivityLog: async () => {},
    createPendingUserMessage: async ({ conversationId, content }) => ({
      id: 'user-message-1',
      conversationId,
      role: 'USER',
      content,
      createdAt: new Date('2026-01-01T00:00:00.000Z')
    }),
    findRecentSentMessages: async () => [],
    findRelevantUserMessages: async () => [],
    completeAssistantTurn: async () => ({
      id: 'assistant-message-1',
      role: 'ASSISTANT',
      content: 'Đã lưu ngữ cảnh.'
    }),
    countSentMessages: async () => 12,
    findSentMessagesAfterOffset: async query => {
      assert.equal(query.skip, 0);
      return [{ role: 'USER', content: 'Tôi thường chọn áo màu xanh.' }];
    },
    updateConversationSummary: async update => {
      summaryUpdates.push(update);
    },
    markMessageFailed: async () => {}
  };
  const service = createAiService({
    repository,
    modelService: {
      generateReply: async ({ conversationSummary }) => {
        receivedSummary = conversationSummary;
        return { text: 'Đã lưu ngữ cảnh.', products: [], sources: [] };
      },
      summarizeConversation: async () =>
        'Khách thường chọn áo màu xanh.'
    },
    catalogService: {
      getProductsClient: async () => ({ products: [] })
    }
  });

  await service.sendMessage({
    userId: 'user-1',
    conversationId: 'conversation-1',
    content: 'Tìm áo màu xanh'
  });

  assert.equal(receivedSummary, '');
  assert.deepEqual(summaryUpdates, [
    {
      conversationId: 'conversation-1',
      summary: 'Khách thường chọn áo màu xanh.',
      messageCount: 12
    }
  ]);
});

test('provider failures mark the customer message failed and surface an error', async () => {
  const { service, calls } = createHarness({
    modelError: Object.assign(new Error('Provider unavailable.'), {
      statusCode: 503
    })
  });

  await assert.rejects(
    service.sendMessage({
      userId: 'user-1',
      conversationId: 'conversation-1',
      content: 'Xin chào'
    }),
    error => error.statusCode === 503
  );

  assert.deepEqual(calls.failedMessageIds, ['message-1']);
});

test('AI operations metrics aggregate success, response time, handoff and cost', async () => {
  const now = new Date('2026-12-11T12:00:00.000Z');
  const repository = {
    getMetricsLogs: async () => [
      {
        action: 'MESSAGE_RECEIVED',
        metadata: {},
        createdAt: now
      },
      {
        action: 'MESSAGE_COMPLETED',
        metadata: {
          durationMs: 900,
          estimatedCostUsd: 0.002
        },
        createdAt: now
      },
      {
        action: 'MESSAGE_FAILED',
        metadata: { durationMs: 1100 },
        createdAt: now
      },
      {
        action: 'HANDOFF_REQUESTED',
        metadata: {},
        createdAt: now
      },
      {
        action: 'FEEDBACK_SUBMITTED',
        metadata: { rating: 'UP' },
        createdAt: now
      }
    ]
  };
  const service = createAiService({
    repository,
    modelService: {},
    catalogService: {}
  });

  const metrics = await service.getOperationsMetrics({
    from: new Date(now.getTime() - 86400000),
    to: now
  });

  assert.equal(metrics.totals.messagesReceived, 1);
  assert.equal(metrics.totals.messagesCompleted, 1);
  assert.equal(metrics.totals.messagesFailed, 1);
  assert.equal(metrics.totals.handoffsRequested, 1);
  assert.equal(metrics.totals.positiveFeedback, 1);
  assert.equal(metrics.averageResponseTimeMs, 1000);
  assert.equal(metrics.rates.handoffRate, 1);
  assert.equal(metrics.estimatedCostUsd, 0.002);
});

test('AI privacy export and delete are scoped to the authenticated user', async () => {
  const calls = [];
  const repository = {
    findPrivacyDataByUserId: async userId => {
      calls.push(['export', userId]);
      return [{ id: 'conversation-1', messages: [] }];
    },
    deleteAiDataByUserId: async userId => {
      calls.push(['delete', userId]);
      return { count: 1 };
    }
  };
  const service = createAiService({
    repository,
    modelService: {},
    catalogService: {}
  });

  const exported = await service.exportPrivacyData('user-1');
  const deleted = await service.deletePrivacyData('user-1');

  assert.equal(exported.conversations[0].id, 'conversation-1');
  assert.equal(deleted.count, 1);
  assert.deepEqual(calls, [
    ['export', 'user-1'],
    ['delete', 'user-1']
  ]);
});

test('daily AI cost limit blocks a new request before creating a user message', async () => {
  const originalLimit = process.env.AI_DAILY_COST_LIMIT_USD;
  process.env.AI_DAILY_COST_LIMIT_USD = '0.001';

  const calls = { pending: 0 };
  const repository = {
    findConversationByIdAndUserId: async () => ({
      id: 'conversation-1',
      userId: 'user-1'
    }),
    getAiUsageCostSince: async () => [{
      metadata: { estimatedCostUsd: 0.002 }
    }],
    createPendingUserMessage: async () => {
      calls.pending += 1;
    }
  };
  const service = createAiService({
    repository,
    modelService: {},
    catalogService: {}
  });

  try {
    await assert.rejects(
      service.sendMessage({
        userId: 'user-1',
        conversationId: 'conversation-1',
        content: 'Tìm áo'
      }),
      error => error.statusCode === 429
    );
    assert.equal(calls.pending, 0);
  } finally {
    if (originalLimit === undefined) {
      delete process.env.AI_DAILY_COST_LIMIT_USD;
    } else {
      process.env.AI_DAILY_COST_LIMIT_USD = originalLimit;
    }
  }
});
