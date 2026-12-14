#!/usr/bin/env bash
# Smoke + isolation + rate-limit check against the running compose stack.
set -euo pipefail
U=${1:-http://localhost:3000}
tok() { curl -sf -XPOST $U/token -H 'content-type: application/json' -d "{\"tenant\":\"$1\",\"role\":\"$2\",\"plan\":\"${3:-free}\"}" | sed 's/.*"token":"\([^"]*\)".*/\1/'; }
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

A=$(tok acme editor pro); B=$(tok globex viewer pro); V=$(tok acme viewer pro)
[ "$(code $U/api/items)" = 401 ] || { echo "FAIL no-token"; exit 1; }
[ "$(code -XPOST $U/api/items -H "authorization: Bearer $A" -H 'content-type: application/json' -d '{"name":"widget"}')" = 201 ] || { echo "FAIL write"; exit 1; }
[ "$(code -XPOST $U/api/items -H "authorization: Bearer $V" -H 'content-type: application/json' -d '{"name":"x"}')" = 403 ] || { echo "FAIL rbac"; exit 1; }
curl -sf $U/api/items -H "authorization: Bearer $B" | grep -q widget && { echo "FAIL tenant leak"; exit 1; }
echo "auth/rbac/isolation OK"

F=$(tok initech viewer free); ok=0; lim=0
for i in $(seq 1 12); do
  c=$(code $U/api/items -H "authorization: Bearer $F")
  [ "$c" = 200 ] && ok=$((ok+1)); [ "$c" = 429 ] && lim=$((lim+1))
done
echo "free-plan burst of 12: allowed=$ok limited=$lim"
[ "$lim" -ge 5 ] || { echo "FAIL rate limit"; exit 1; }
echo "SMOKE PASS"
