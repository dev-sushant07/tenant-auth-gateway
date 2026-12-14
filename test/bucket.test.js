// Needs Redis (CI service container). Skipped locally if REDIS_URL unset.
const test = require('node:test');
const assert = require('node:assert');
const Redis = require('ioredis');
const { allow } = require('../src/bucket');

test('token bucket: burst, deny, refill', { skip: !process.env.REDIS_URL }, async () => {
  const r = new Redis(process.env.REDIS_URL);
  const k = `t:${Date.now()}`;
  const t0 = Date.now();
  const res = [];
  for (let i = 0; i < 4; i++) res.push(await allow(r, k, 3, 1, t0));
  assert.deepStrictEqual(res, [true, true, true, false]);
  assert.ok(await allow(r, k, 3, 1, t0 + 1100)); // 1 token refilled
  r.disconnect();
});
