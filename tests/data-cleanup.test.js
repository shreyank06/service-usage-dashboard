const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanUsage } = require('../data');

test('removes duplicates, restores the missing web-gateway day, and omits invalid cost', () => {
  const payments = { date: '2026-10-12', service: 'payments-api', region: 'ap-south-1', requests: 90000, errors: 300, p95_ms: 170, cost_usd: 90 };
  const source = [
    payments,
    { ...payments },
    { date: '2026-10-19', service: 'Payments-API', region: 'ap-south-1', requests: 588035, errors: 737, p95_ms: 46, cost_usd: 147.03 },
    { date: '2026-10-09', service: 'search', region: 'ap-southeast-1', requests: 1000, errors: 10, p95_ms: null, cost_usd: -130.28 },
  ];

  const cleaned = cleanUsage(source);
  assert.equal(cleaned.length, 3);
  assert.equal(cleaned.filter((row) => row.date === '2026-10-12' && row.service === 'payments-api').length, 1);
  assert.ok(cleaned.some((row) => row.date === '2026-10-19' && row.service === 'web-gateway' && row.requests === 588035));
  const search = cleaned.find((row) => row.service === 'search');
  assert.equal(search.cost_usd, null);
  assert.equal(search.p95_ms, null);
});
