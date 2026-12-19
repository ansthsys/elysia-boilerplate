# Cache

Caches the public posts list in Redis with Bun's built-in client (no dependency). It is inactive unless `REDIS_URL` is set, and a Redis failure never fails a request: the code falls back to the database. It is an example: remove it with the [removal recipe](../recipes/remove-an-example.md#cache).

| Option               | Use when                                          | You change                   | Details                       |
| -------------------- | ------------------------------------------------- | ---------------------------- | ----------------------------- |
| No cache (default)   | the database answers fast enough                  | nothing                      | —                             |
| Redis cache-aside    | an expensive read is repeated often by many users | `REDIS_URL`                  | [How it works](#how-it-works) |
| HTTP caching headers | public responses a CDN or browser may reuse       | `Cache-Control` on the route | [Customizing](#customizing)   |

## How it works

```mermaid
flowchart LR
  L[GET /api/posts] --> K["key = posts:list:v{version}:{sha1(query)}"]
  K --> H{in Redis?}
  H -- yes --> R[return cached page]
  H -- no --> D[(database)] --> S["SET key EX 30"] --> R
  W[create / update / delete / publish] --> I["INCR posts:version"]
```

| Piece          | Where                                                                                                                              |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Client         | `src/infra/redis.ts`: `redis` or `null`                                                                                            |
| Cache-aside    | `listPublished` in `src/modules/posts/service.ts`                                                                                  |
| Invalidation   | every successful post write increments `posts:version`, so all cached pages become unreachable at once; old keys expire after 30 s |
| Dates on a hit | cached JSON holds ISO strings; they are turned back into `Date` objects so responses validate exactly like database results        |
| Failure        | any Redis error is logged (warn) and the database is used                                                                          |

The client uses `connectionTimeout: 1000` and `maxRetries: 1`. With Bun's defaults (10 s timeout, 20 retries) an unreachable Redis delayed every cached request by about 10 s; with these limits the fallback takes milliseconds.

## Configuration

| Variable    | Default | Required | Description                                             |
| ----------- | ------- | -------- | ------------------------------------------------------- |
| `REDIS_URL` | —       | no       | `redis://` or `rediss://` (TLS); empty disables caching |

**Change**

```bash
docker compose --profile redis up -d redis     # redis:8-alpine with AOF persistence
REDIS_URL=redis://localhost:6379
```

**Verify**

```bash
bun test test/cache.test.ts
docker compose exec redis redis-cli --scan --pattern 'posts:list:*'
```

**Gotchas**

- Cached pages can be up to 30 s old for changes made outside the posts service (direct SQL, another app).
- Keys include the full query, so every filter combination is cached separately.

## Other Redis uses

<details>
<summary>Distributed rate limit, realtime pub/sub, Better Auth secondary storage</summary>

**Rate limit shared by all instances**: `elysia-rate-limit` accepts a custom store through its `context` option (an object with `init`, `increment`, `decrement`, `reset`, `kill`); implement `increment` with `INCR` + `PEXPIRE`. See [elysia-rate-limit](https://github.com/rayriffy/elysia-rate-limit).

**Realtime across instances**: relay events through Redis pub/sub, see [Realtime → Scaling](realtime.md#scaling).

**Better Auth sessions in Redis**:

```ts
secondaryStorage: {
	get: (key) => redis.get(key),
	set: (key, value, ttl) => (ttl ? redis.set(key, value, 'EX', ttl) : redis.set(key, value)),
	delete: async (key) => void (await redis.del(key)),
}
```

See [Better Auth: secondary storage](https://www.better-auth.com/docs/concepts/database#secondary-storage).

</details>

## Managed Redis

Any Redis-compatible service works with `rediss://` URLs: Upstash, Redis Cloud, AWS ElastiCache, Railway, DigitalOcean Managed Caching. Use the TLS URL the provider gives you.

## Customizing

- Cache another read: copy the key, read, write and invalidate steps around that service function, with its own version key.
- HTTP caching instead: `set.headers['cache-control'] = 'public, max-age=30'` on a public route lets a CDN cache it without Redis.

## Endpoints

None of its own: it caches the response data of `GET /api/posts` and clears it when a post changes.

## Removing

Follow [Remove an example → Cache](../recipes/remove-an-example.md#cache).

## Troubleshooting

| Symptom                            | Cause                                 | Fix                                                   |
| ---------------------------------- | ------------------------------------- | ----------------------------------------------------- |
| `posts cache unavailable` warnings | Redis is unreachable                  | Start Redis or unset `REDIS_URL`; requests still work |
| Stale list after an update         | The update bypassed the posts service | Increment `posts:version`, or wait for the 30 s TTL   |
| `REDIS_URL must be a redis:// ...` | Wrong scheme                          | Use `redis://` or `rediss://`                         |

## References

- [Bun: Redis](https://bun.com/docs/runtime/redis)
- [Redis: cache-aside](https://redis.io/learn/howtos/solutions/microservices/caching)
