const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { cleanUsage } = require('../data');

test('cleans the source data to 240 service-days and preserves both October 19 services', () => {
  const source = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'service-usage.json'), 'utf8'));
  const cleaned = cleanUsage(source);

  assert.equal(cleaned.length, 240);
  const serviceCounts = Object.fromEntries([...new Set(cleaned.map((row) => row.service))].map((service) => [
    service,
    cleaned.filter((row) => row.service === service).length,
  ]));
  assert.deepEqual(serviceCounts, {
    'auth-api': 30,
    ledger: 30,
    'media-resize': 30,
    notifications: 30,
    'payments-api': 30,
    reports: 30,
    search: 30,
    'web-gateway': 30,
  });
  assert.equal(cleaned.filter((row) => row.date === '2026-10-12' && row.service === 'payments-api').length, 1);

  const october19 = cleaned.filter((row) => row.date === '2026-10-19');
  assert.equal(october19.length, 8);
  assert.ok(october19.some((row) => row.service === 'payments-api' && row.requests === 95398 && row.p95_ms === 183));
  assert.ok(october19.some((row) => row.service === 'web-gateway' && row.requests === 588035 && row.p95_ms === 46));

  const invalidCost = cleaned.find((row) => row.date === '2026-10-09' && row.service === 'search');
  assert.equal(invalidCost.cost_usd, null);
  assert.ok(cleaned.some((row) => row.p95_ms === null));
});
