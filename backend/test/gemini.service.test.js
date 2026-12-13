const assert = require('node:assert/strict');
const test = require('node:test');
const axios = require('axios');

const {
  createGeminiService,
  ...geminiService
} = require('../src/modules/ai/gemini.service');

test('Gemini runs the product-search tool and includes its result in the next request', async () => {
  const originalPost = axios.post;
  const originalApiKey = process.env.GEMINI_API_KEY;
  const requests = [];
  const searchedArguments = [];
  const product = {
    id: 'product-1',
    name: 'Áo sơ mi trắng'
  };

  process.env.GEMINI_API_KEY = 'test-key';
  axios.post = async (url, body) => {
    requests.push({ url, body });

    if (requests.length === 1) {
      return {
        data: {
          candidates: [
            {
              content: {
                parts: [
                  {
                    functionCall: {
                      name: 'search_products',
                      args: { search: 'áo sơ mi trắng' }
                    }
                  }
                ]
              }
            }
          ]
        }
      };
    }

    return {
      data: {
        candidates: [
          {
            content: {
              parts: [{ text: 'Mình tìm thấy mẫu áo sơ mi trắng.' }]
            }
          }
        ]
      }
    };
  };

  try {
    const result = await geminiService.generateReply({
      history: [{ role: 'USER', content: 'Tìm áo sơ mi trắng' }],
      searchProducts: async args => {
        searchedArguments.push(args);
        return [product];
      }
    });

    assert.equal(result.text, 'Mình tìm thấy mẫu áo sơ mi trắng.');
    assert.deepEqual(result.products, [product]);
    assert.deepEqual(searchedArguments, [
      { search: 'áo sơ mi trắng' }
    ]);
    assert.equal(requests.length, 2);
    assert.ok(requests[0].body.tools);
    assert.match(
      requests[0].body.systemInstruction.parts[0].text,
      /Khi khách yêu cầu so sánh các sản phẩm/
    );
    assert.match(
      requests[0].body.systemInstruction.parts[0].text,
      /không phải từ khóa bắt buộc trong tên sản phẩm/
    );
    assert.match(
      requests[0].body.systemInstruction.parts[0].text,
      /Mình chưa có đủ thông tin để trả lời chính xác câu này/
    );
    assert.match(
      requests[0].body.systemInstruction.parts[0].text,
      /hotline và Zalo trong mục "Liên hệ"/
    );
    assert.deepEqual(
      requests[1].body.contents[2].parts[0].functionResponse.response,
      { products: [product] }
    );
  } finally {
    axios.post = originalPost;
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
  }
});

test('Gemini rejects searches without filters and caps total tool executions', async () => {
  const requests = [];
  let searchCalls = 0;
  const service = createGeminiService({
    env: { GEMINI_API_KEY: 'test-key' },
    httpClient: {
      post: async (url, body) => {
        requests.push({ url, body });
        if (requests.length === 1) {
          return {
            data: {
              candidates: [{
                content: {
                  parts: [
                    {
                      functionCall: {
                        name: 'search_products',
                        args: {}
                      }
                    },
                    ...Array.from({ length: 5 }, (_, index) => ({
                      functionCall: {
                        name: 'search_products',
                        args: { search: `áo ${index}` }
                      }
                    }))
                  ]
                }
              }]
            }
          };
        }

        return {
          data: {
            candidates: [{
              content: { parts: [{ text: 'Đã tìm các mẫu phù hợp.' }] }
            }]
          }
        };
      }
    }
  });

  await service.generateReply({
    history: [{ role: 'USER', content: 'Tìm áo' }],
    searchProducts: async () => {
      searchCalls += 1;
      return [];
    },
    getProductDetails: async () => [],
    lookupMyOrders: async () => [],
    searchPolicies: async () => []
  });

  assert.equal(searchCalls, 3);
  const functionResponses =
    requests[1].body.contents[2].parts;
  assert.equal(functionResponses.length, 6);
  assert.match(
    JSON.stringify(functionResponses[0].functionResponse.response),
    /tiêu chí tìm kiếm/
  );
  assert.match(
    JSON.stringify(functionResponses[5].functionResponse.response),
    /giới hạn số lần tra cứu/
  );
});

test('Gemini retries one transient provider failure', async () => {
  let requestCount = 0;
  const service = createGeminiService({
    env: { GEMINI_API_KEY: 'test-key' },
    httpClient: {
      post: async () => {
        requestCount += 1;
        if (requestCount === 1) {
          throw Object.assign(new Error('temporary timeout'), {
            code: 'ETIMEDOUT'
          });
        }
        return {
          data: {
            candidates: [{
              content: { parts: [{ text: 'Đã kết nối lại.' }] }
            }]
          }
        };
      }
    }
  });

  const result = await service.generateReply({
    history: [{ role: 'USER', content: 'Xin chào' }],
    searchProducts: async () => []
  });

  assert.equal(result.text, 'Đã kết nối lại.');
  assert.equal(requestCount, 2);
});

test('Gemini uses the authenticated order lookup tool', async () => {
  const requests = [];
  const lookupCalls = [];
  const service = createGeminiService({
    env: { GEMINI_API_KEY: 'test-key' },
    httpClient: {
      post: async (url, body) => {
        requests.push({ url, body });
        if (requests.length === 1) {
          return {
            data: {
              candidates: [{
                content: {
                  parts: [{
                    functionCall: {
                      name: 'lookup_my_orders',
                      args: { orderNumber: 'FH-2026-001' }
                    }
                  }]
                }
              }]
            }
          };
        }

        return {
          data: {
            candidates: [{
              content: {
                parts: [{ text: 'Đơn FH-2026-001 đang được giao.' }]
              }
            }]
          }
        };
      }
    }
  });

  const result = await service.generateReply({
    history: [{ role: 'USER', content: 'Đơn FH-2026-001 sao rồi?' }],
    searchProducts: async () => [],
    getProductDetails: async () => [],
    lookupMyOrders: async args => {
      lookupCalls.push(args);
      return [{ orderNumber: 'FH-2026-001', statusLabel: 'Đang giao hàng' }];
    },
    searchPolicies: async () => []
  });

  assert.equal(result.text, 'Đơn FH-2026-001 đang được giao.');
  assert.deepEqual(lookupCalls, [{ orderNumber: 'FH-2026-001' }]);
  assert.deepEqual(
    requests[1].body.contents[2].parts[0].functionResponse.response,
    {
      orders: [{
        orderNumber: 'FH-2026-001',
        statusLabel: 'Đang giao hàng'
      }]
    }
  );
});

test('Gemini policy tool returns retrieved documents and source citations', async () => {
  const requests = [];
  const document = {
    id: 'shipping-delivery-time',
    title: 'Chính sách vận chuyển - Thời gian giao hàng',
    url: '/shipping-policy',
    content: 'Các tỉnh nhận hàng trong 2 - 5 ngày làm việc.'
  };
  const service = createGeminiService({
    env: {
      GEMINI_API_KEY: 'test-key',
      GEMINI_MODEL: 'gemini-test'
    },
    httpClient: {
      post: async (url, body) => {
        requests.push({ url, body });
        if (requests.length === 1) {
          return {
            data: {
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        functionCall: {
                          name: 'search_store_policies',
                          args: { query: 'Thời gian giao hàng' }
                        }
                      }
                    ]
                  }
                }
              ]
            }
          };
        }

        return {
          data: {
            candidates: [
              {
                content: {
                  parts: [{ text: 'Dự kiến 2 - 5 ngày làm việc.' }]
                }
              }
            ]
          }
        };
      }
    }
  });

  const result = await service.generateReply({
    history: [{ role: 'USER', content: 'Bao lâu giao tới tỉnh?' }],
    searchProducts: async () => [],
    getProductDetails: async () => [],
    searchPolicies: async () => [document]
  });

  assert.equal(result.text, 'Dự kiến 2 - 5 ngày làm việc.');
  assert.deepEqual(result.sources, [
    {
      id: document.id,
      title: document.title,
      url: document.url
    }
  ]);
  assert.equal(
    requests[1].body.contents[2].parts[0].functionResponse.response
      .documents[0].content,
    document.content
  );
});

test('Gemini answers with retrieved policy context and citations without a tool call', async () => {
  const requests = [];
  const service = createGeminiService({
    env: { GEMINI_API_KEY: 'test-key' },
    httpClient: {
      post: async (url, body) => {
        requests.push({ url, body });
        return {
          data: {
            candidates: [{
              content: {
                parts: [{
                  text: 'Các tỉnh khác dự kiến nhận hàng sau 2 - 5 ngày làm việc.'
                }]
              }
            }]
          }
        };
      }
    }
  });

  const result = await service.generateReply({
    history: [{ role: 'USER', content: 'Tỉnh khác giao bao lâu?' }],
    policyDocuments: [{
      id: 'delivery-time',
      title: 'Thời gian giao hàng',
      url: '/shipping-policy',
      content: 'Các tỉnh khác dự kiến nhận hàng sau 2 - 5 ngày làm việc.'
    }],
    searchProducts: async () => [],
    getProductDetails: async () => [],
    searchPolicies: async () => []
  });

  assert.doesNotMatch(
    requests[0].body.systemInstruction.parts[0].text,
    /Các tỉnh khác dự kiến nhận hàng sau 2 - 5 ngày làm việc/
  );
  assert.match(
    requests[0].body.contents[0].parts[0].text,
    /Các tỉnh khác dự kiến nhận hàng sau 2 - 5 ngày làm việc/
  );
  assert.deepEqual(result.sources, [{
    id: 'delivery-time',
    title: 'Thời gian giao hàng',
    url: '/shipping-policy'
  }]);
});

test('Gemini keeps policy RAG and shopping memory in user context, not system instructions', async () => {
  let request;
  const service = createGeminiService({
    env: { GEMINI_API_KEY: 'test-key' },
    httpClient: {
      post: async (url, body) => {
        request = { url, body };
        return {
          data: {
            candidates: [{
              content: { parts: [{ text: 'Mình đã hiểu sở thích của bạn.' }] }
            }]
          }
        };
      }
    }
  });

  await service.generateReply({
    history: [{ role: 'USER', content: 'Còn mẫu nào tương tự không?' }],
    conversationSummary: 'Khách ưu tiên màu xanh và phong cách tối giản.',
    relevantMemory: 'Khách từng xem áo sơ mi xanh.',
    policyDocuments: [{
      id: 'returns',
      title: 'Đổi trả',
      content: 'Yêu cầu đổi trả trong vòng 7 ngày.'
    }],
    searchProducts: async () => [],
    getProductDetails: async () => [],
    lookupMyOrders: async () => [],
    searchPolicies: async () => []
  });

  const systemInstruction =
    request.body.systemInstruction.parts[0].text;
  const userContext = request.body.contents[0].parts[0].text;
  assert.doesNotMatch(systemInstruction, /Khách ưu tiên màu xanh/);
  assert.doesNotMatch(systemInstruction, /Yêu cầu đổi trả trong vòng 7 ngày/);
  assert.match(userContext, /conversationSummary/);
  assert.match(userContext, /relevantPastConversation/);
  assert.match(userContext, /policies/);
  assert.match(userContext, /Còn mẫu nào tương tự không/);
});

test('conversation summaries are generated through the configured Gemini provider', async () => {
  let request;
  const service = createGeminiService({
    env: {
      GEMINI_API_KEY: 'test-key',
      GEMINI_MODEL: 'gemini-test'
    },
    httpClient: {
      post: async (url, body) => {
        request = { url, body };
        return {
          data: {
            candidates: [
              {
                content: {
                  parts: [{ text: 'Khách đang tìm áo sơ mi xanh.' }]
                }
              }
            ]
          }
        };
      }
    }
  });

  const summary = await service.summarizeConversation({
    existingSummary: '',
    messages: [
      { role: 'USER', content: 'Tôi tìm áo sơ mi xanh.' },
      {
        role: 'ASSISTANT',
        content: 'Có size M và L.',
        products: [{ name: 'Áo sơ mi xanh' }]
      }
    ]
  });

  assert.equal(summary, 'Khách đang tìm áo sơ mi xanh.');
  assert.match(
    request.body.contents[0].parts[0].text,
    /Sản phẩm từng hiển thị:.*Áo sơ mi xanh/
  );
  assert.equal(request.body.generationConfig.maxOutputTokens, 350);
});

test('Gemini reports missing server-side credentials without making a request', async () => {
  const originalApiKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    await assert.rejects(
      geminiService.generateReply({
        history: [{ role: 'USER', content: 'Xin chào' }],
        searchProducts: async () => []
      }),
      error => error.statusCode === 503
    );
  } finally {
    if (originalApiKey !== undefined) {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
  }
});

test('Gemini returns usage data and opens a circuit after repeated provider failures', async () => {
  let requestCount = 0;
  const service = createGeminiService({
    env: {
      GEMINI_API_KEY: 'test-key',
      AI_PROVIDER_FAILURE_THRESHOLD: '2',
      AI_PROVIDER_COOLDOWN_MS: '60000'
    },
    httpClient: {
      post: async () => {
        requestCount += 1;
        if (requestCount <= 4) {
          throw new Error('provider unavailable');
        }
        return {
          data: {
            usageMetadata: {
              promptTokenCount: 100,
              candidatesTokenCount: 40,
              totalTokenCount: 140
            },
            candidates: [{
              content: {
                parts: [{ text: 'Xin chào.' }]
              }
            }]
          }
        };
      }
    }
  });

  await assert.rejects(
    service.generateReply({
      history: [{ role: 'USER', content: 'Xin chào' }],
      searchProducts: async () => []
    }),
    error => error.statusCode === 502
  );
  await assert.rejects(
    service.generateReply({
      history: [{ role: 'USER', content: 'Xin chào lần hai' }],
      searchProducts: async () => []
    }),
    error => error.statusCode === 502
  );
  await assert.rejects(
    service.generateReply({
      history: [{ role: 'USER', content: 'Xin chào lần ba' }],
      searchProducts: async () => []
    }),
    error => error.statusCode === 503
  );

  assert.equal(requestCount, 4);
});

test('Gemini exposes token usage for cost monitoring', async () => {
  const service = createGeminiService({
    env: { GEMINI_API_KEY: 'test-key' },
    httpClient: {
      post: async () => ({
        data: {
          usageMetadata: {
            promptTokenCount: 125,
            candidatesTokenCount: 75,
            totalTokenCount: 200
          },
          candidates: [{
            content: {
              parts: [{ text: 'Đã có câu trả lời.' }]
            }
          }]
        }
      })
    }
  });

  const result = await service.generateReply({
    history: [{ role: 'USER', content: 'Kiểm tra chi phí' }],
    searchProducts: async () => []
  });

  assert.deepEqual(result.usage, {
    inputTokens: 125,
    outputTokens: 75,
    totalTokens: 200
  });
});
