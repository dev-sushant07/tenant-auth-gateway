// Token bucket in Redis. Lua keeps refill+take atomic across gateway replicas.
const LUA = `
local k=KEYS[1]
local cap=tonumber(ARGV[1]) local rate=tonumber(ARGV[2]) local now=tonumber(ARGV[3])
local d=redis.call('HMGET',k,'t','ts')
local t=tonumber(d[1]) local ts=tonumber(d[2])
if t==nil then t=cap ts=now end
t=math.min(cap,t+(now-ts)*rate/1000)
local ok=0
if t>=1 then t=t-1 ok=1 end
redis.call('HSET',k,'t',t,'ts',now)
redis.call('PEXPIRE',k,math.ceil(cap/rate*1000)+1000)
return ok`;

// allow(redis, key, capacity, refillPerSec) -> boolean
async function allow(redis, key, cap, rate, now = Date.now()) {
  return (await redis.eval(LUA, 1, key, cap, rate, now)) === 1;
}
module.exports = { allow };
