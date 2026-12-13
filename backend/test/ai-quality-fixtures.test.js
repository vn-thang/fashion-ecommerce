const assert = require('node:assert/strict');
const test = require('node:test');
const cases = require('./fixtures/ai-quality-cases.json');

test('AI quality suite has complete coverage and unique cases', () => {
  const categories = new Set(cases.map(item => item.category));
  const ids = new Set(cases.map(item => item.id));

  assert.equal(ids.size, cases.length);
  assert.ok(categories.has('product_search'));
  assert.ok(categories.has('product_detail'));
  assert.ok(categories.has('memory'));
  assert.ok(categories.has('policy'));
  assert.ok(categories.has('order'));
  assert.ok(categories.has('handoff'));
  assert.ok(categories.has('provider'));
  assert.ok(categories.has('cost'));
  assert.ok(categories.has('privacy'));

  for (const item of cases) {
    assert.ok(item.question);
    assert.ok(item.successCriteria);
  }
});
