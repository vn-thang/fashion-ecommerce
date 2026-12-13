const assert = require('node:assert/strict');
const test = require('node:test');

const {
  retrievePolicyDocuments
} = require('../src/modules/ai/policyKnowledge');

test('policy retrieval finds the published delivery-time rules and source link', () => {
  const documents = retrievePolicyDocuments(
    'Bao lâu giao hàng đến tỉnh thành khác?'
  );

  assert.ok(documents.some(document =>
    document.content.includes('2 - 5 ngày làm việc')
  ));
  assert.ok(documents.some(document =>
    document.url === '/shipping-policy'
  ));
});

test('policy retrieval finds the seven-day return deadline', () => {
  const documents = retrievePolicyDocuments(
    'Khách có bao nhiêu ngày để gửi yêu cầu trả hàng?'
  );

  assert.ok(documents.some(document =>
    document.content.includes('7 ngày')
  ));
  assert.ok(documents.every(document =>
    document.url === '/refund-policy'
  ));
});

test('generic policy requests do not receive unrelated policy documents', () => {
  assert.deepEqual(retrievePolicyDocuments('Chính sách'), []);
});
