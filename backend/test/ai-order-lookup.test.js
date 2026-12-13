const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const test = require('node:test');

const repositoryPath = path.resolve(
  __dirname,
  '../src/modules/order/order.repository.js'
);
const originalLoad = Module._load;
let repository;
let prismaCalls;

const loadRepositoryWithFakePrisma = () => {
  prismaCalls = [];
  const prisma = {
    order: {
      findMany: async query => {
        prismaCalls.push(query);
        return [];
      }
    }
  };

  Module._load = function (request, parent, isMain) {
    if (
      parent?.filename === repositoryPath &&
      request === '../../config/database'
    ) {
      return prisma;
    }

    return originalLoad.call(this, request, parent, isMain);
  };

  delete require.cache[repositoryPath];
  repository = require(repositoryPath);
  Module._load = originalLoad;
};

test('AI order lookup scopes all results to the authenticated user and selects no contact details', async () => {
  loadRepositoryWithFakePrisma();

  await repository.findOrdersForAiByUserId(
    'authenticated-user-id',
    'FH-2026-001'
  );

  const query = prismaCalls[0];
  assert.equal(query.where.userId, 'authenticated-user-id');
  assert.deepEqual(query.where.orderNumber, {
    equals: 'FH-2026-001',
    mode: 'insensitive'
  });
  assert.equal(query.take, 1);
  assert.equal(query.select.phoneNumber, undefined);
  assert.equal(query.select.addressLine, undefined);
  assert.equal(query.select.note, undefined);
  assert.equal(query.select.payment.select.transactionRef, undefined);
});

test('AI order lookup returns only the latest three orders when no number is given', async () => {
  loadRepositoryWithFakePrisma();

  await repository.findOrdersForAiByUserId('authenticated-user-id', '');

  assert.deepEqual(prismaCalls[0].where, {
    userId: 'authenticated-user-id'
  });
  assert.equal(prismaCalls[0].take, 3);
});
