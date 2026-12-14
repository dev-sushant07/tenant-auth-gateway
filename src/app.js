const express = require('express');
const { sign, authenticate, requirePerm } = require('./auth');
const { allow } = require('./bucket');

// Per-tenant plans: burst capacity and refill rate (tokens/sec).
const PLANS = { free: { cap: 5, rate: 1 }, pro: { cap: 50, rate: 20 } };

function createApp(redis) {
  const app = express();
  app.use(express.json());

  // Demo-only token issuer. A real deployment delegates to an IdP.
  app.post('/token', (req, res) => {
    const { tenant, role, plan = 'free' } = req.body || {};
    if (!tenant || !role) return res.status(400).json({ error: 'tenant and role required' });
    res.json({ token: sign({ sub: `${tenant}-${role}`, tenant, role, plan }) });
  });

  app.get('/healthz', (_q, res) => res.json({ ok: true }));

  app.use('/api', authenticate, async (req, res, next) => {
    const p = PLANS[req.user.plan] || PLANS.free;
    if (!(await allow(redis, `rl:${req.user.tenant}`, p.cap, p.rate))) {
      res.set('Retry-After', String(Math.ceil(1 / p.rate)));
      return res.status(429).json({ error: 'rate limited' });
    }
    next();
  });

  // Tenant data isolation: every key is namespaced by the token's tenant.
  app.get('/api/items', requirePerm('read'), async (req, res) => {
    res.json({ tenant: req.user.tenant, items: await redis.smembers(`items:${req.user.tenant}`) });
  });
  app.post('/api/items', requirePerm('write'), async (req, res) => {
    await redis.sadd(`items:${req.user.tenant}`, String(req.body.name));
    res.status(201).json({ ok: true });
  });
  app.delete('/api/items', requirePerm('manage'), async (req, res) => {
    await redis.del(`items:${req.user.tenant}`);
    res.json({ ok: true });
  });
  return app;
}
module.exports = { createApp };
