const assert = require('node:assert/strict');
const test = require('node:test');

const { createAiService } = require('../src/modules/ai/ai.service');
const aiValidation = require('../src/modules/ai/ai.validation');
const authorize = require('../src/middlewares/role.middleware');

test('admin conversation list validates pagination and passes a bounded search', async () => {
  const calls = [];
  const service = createAiService({
    repository: {
      findAdminConversations: async query => {
        calls.push(query);
        return {
          items: [{ id: 'conversation-1' }],
          total: 21
        };
      }
    },
    modelService: {},
    catalogService: {}
  });

  const result = await service.getAdminConversations({
    page: 2,
    limit: 10,
    search: '  Mai  '
  });

  assert.deepEqual(calls, [
    { skip: 10, take: 10, search: 'Mai' }
  ]);
  assert.deepEqual(result.pagination, {
    page: 2,
    limit: 10,
    total: 21,
    totalPages: 3
  });
  await assert.rejects(
    service.getAdminConversations({ page: 0 }),
    error => error.statusCode === 400
  );
  await assert.rejects(
    service.getAdminConversations({ limit: 101 }),
    error => error.statusCode === 400
  );
});

test('admin conversation details are capped at the recent 50 messages', async () => {
  const calls = [];
  const service = createAiService({
    repository: {
      findAdminConversationById: async (...args) => {
        calls.push(args);
        return { id: args[0], messages: [] };
      }
    },
    modelService: {},
    catalogService: {}
  });

  const result = await service.getAdminConversationDetails(
    'conversation-1'
  );

  assert.equal(result.id, 'conversation-1');
  assert.deepEqual(calls, [['conversation-1', 50]]);
});

test('admin conversation detail returns not found for unknown IDs', async () => {
  const service = createAiService({
    repository: {
      findAdminConversationById: async () => null
    },
    modelService: {},
    catalogService: {}
  });

  await assert.rejects(
    service.getAdminConversationDetails('unknown'),
    error => error.statusCode === 404
  );
});

test('admin conversation list middleware rejects invalid pagination and search', () => {
  const invoke = query => {
    const request = { query };
    const response = {
      statusCode: null,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        this.body = body;
        return this;
      }
    };
    let continued = false;

    aiValidation.validateAdminConversationList(
      request,
      response,
      () => {
        continued = true;
      }
    );

    return { request, response, continued };
  };

  const invalidPage = invoke({ page: '0' });
  assert.equal(invalidPage.response.statusCode, 400);
  assert.equal(invalidPage.continued, false);

  const invalidSearch = invoke({ search: 'x'.repeat(101) });
  assert.equal(invalidSearch.response.statusCode, 400);
  assert.equal(invalidSearch.continued, false);

  const valid = invoke({ page: '2', limit: '25', search: '  An  ' });
  assert.deepEqual(valid.request.adminConversationFilters, {
    page: 2,
    limit: 25,
    search: 'An'
  });
  assert.equal(valid.continued, true);
});

test('staff users are denied admin-only AI conversation access', () => {
  const middleware = authorize('Admin');
  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json() {
      return this;
    }
  };
  let continued = false;

  middleware(
    { user: { role: 'Staff' } },
    response,
    () => {
      continued = true;
    }
  );

  assert.equal(response.statusCode, 403);
  assert.equal(continued, false);
});
