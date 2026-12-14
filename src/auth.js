const jwt = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

const sign = (claims) => jwt.sign(claims, SECRET, { expiresIn: '1h' });

// Verifies JWT; tenant comes ONLY from the signed token, never from client headers.
function authenticate(req, res, next) {
  const h = req.get('authorization') || '';
  try {
    req.user = jwt.verify(h.replace(/^Bearer /, ''), SECRET);
    if (!req.user.tenant) throw new Error('no tenant');
    next();
  } catch {
    res.status(401).json({ error: 'unauthorized' });
  }
}

const ROLE_PERMS = {
  admin: ['read', 'write', 'manage'],
  editor: ['read', 'write'],
  viewer: ['read'],
};
const can = (role, perm) => (ROLE_PERMS[role] || []).includes(perm);

const requirePerm = (perm) => (req, res, next) =>
  can(req.user.role, perm) ? next() : res.status(403).json({ error: 'forbidden' });

module.exports = { sign, authenticate, requirePerm, can };
