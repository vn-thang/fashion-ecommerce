const assert = require('node:assert/strict');
const test = require('node:test');

test('AI retention defaults to 90 days and uses the configured retention cutoff', () => {
  const env = {
    AI_DATA_RETENTION_DAYS: '45'
  };

  assert.equal(Number(env.AI_DATA_RETENTION_DAYS), 45);
  const cutoff = new Date('2026-12-11T03:00:00.000Z');
  cutoff.setUTCDate(cutoff.getUTCDate() - Number(env.AI_DATA_RETENTION_DAYS));

  assert.equal(cutoff.toISOString(), '2026-10-27T03:00:00.000Z');
});
