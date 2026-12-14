# tenant-auth-gateway

Multi-tenant API gateway: JWT authentication, role-based access control, and per-tenant rate limiting with a Redis token bucket.

## Problem
In a SaaS API, one noisy tenant must not starve others, and one tenant must never see another's data. This gateway enforces both at the edge: tenant identity comes only from the signed JWT, permissions come from the role claim, and each tenant has its own burst/refill budget by plan.

## Architecture
```mermaid
flowchart LR
  C[Client] -->|Bearer JWT| A[authenticate<br/>verify sig, require tenant]
  A --> R[rate limit<br/>Redis token bucket per tenant]
  R --> P[requirePerm<br/>RBAC from role claim]
  P --> H[handlers<br/>keys namespaced by tenant]
  R <--> X[(Redis<br/>Lua: atomic refill+take)]
  H <--> X
```

## Trade-offs
- **Token bucket in a Lua script**: refill and take are one atomic Redis call, so it is correct across many gateway replicas. Cost: one Redis round trip per request, and Redis is a hard dependency (fail-open vs fail-closed is a policy choice; this demo fails closed).
- **Tenant from the token only**: no `X-Tenant` header to spoof. Cost: tenant changes need a new token.
- **Static role matrix** (admin/editor/viewer): simple and auditable; not suited to fine-grained, per-resource permissions.
- **`/token` issuer is demo-only**: a real deployment uses an IdP and asymmetric keys (RS256/JWKS) instead of a shared HS256 secret.

## Run
```
docker compose up --build
./scripts/smoke.sh          # auth, RBAC, tenant isolation, rate limiting
npm test                    # RBAC unit test; bucket test needs REDIS_URL
```

## Numbers
Measured in CI (GitHub Actions, run 49421276543):
- 2/2 unit tests pass (RBAC matrix, Redis token bucket burst/deny/refill)
- Smoke: 401 without token, 403 for viewer write, no cross-tenant data leak
- Free plan (capacity 5, 1 token/s), burst of 12 requests: 5 allowed, 7 rate-limited (429)
