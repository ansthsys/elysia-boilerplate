# Security

The API ships with safe default headers, an explicit CORS allow-list that works with cookie sessions, and per-IP rate limiting that trusts proxy headers only when told to. These are core plugins registered in `src/app.ts`.

| Option           | Use when                                      | You change                                                       | Details                                           |
| ---------------- | --------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------- |
| Security headers | always (on by default)                        | `src/http/plugins/security-headers.ts`                           | [Headers](#headers)                               |
| CORS             | a browser frontend calls the API with cookies | `CORS_ORIGINS` (default `http://localhost:5173`)                 | [CORS](#cors)                                     |
| Rate limit       | always; set `TRUST_PROXY=true` behind a proxy | `RATE_LIMIT_*` (default 100 requests per minute per IP)          | [Rate limiting](#rate-limiting)                   |
| Auth rate limit  | sign-in and sign-up endpoints                 | Better Auth's limiter, 20 per 60 s; follows `RATE_LIMIT_ENABLED` | [Auth](auth.md)                                   |
| Input validation | every route                                   | the route's `body`, `query` and `params` schemas                 | [Validation and errors](validation-and-errors.md) |
| Log redaction    | always                                        | `src/infra/logger.ts`                                            | [Logging](logging.md#what-is-never-logged)        |

## How it works

`src/app.ts` registers the plugins in this order: security headers, request logger, rate limit, error handler, CORS. The rate limiter comes before the error handler so its `Retry-After` header reaches 429 responses. Headers are set in `onRequest`, so they are present on every response, including errors and unknown routes.

## Configuration

| Variable               | Default                                 | Required | Description                                                                                    |
| ---------------------- | --------------------------------------- | -------- | ---------------------------------------------------------------------------------------------- |
| `CORS_ORIGINS`         | `http://localhost:5173`                 | no       | Comma-separated origins allowed to call the API with credentials; `*` is rejected              |
| `TRUST_PROXY`          | `false`                                 | no       | `true` only behind a reverse proxy: the client IP comes from the first `X-Forwarded-For` entry |
| `RATE_LIMIT_ENABLED`   | `true` (`false` in `.env.test.example`) | no       | `false` disables the limiter                                                                   |
| `RATE_LIMIT_MAX`       | `100`                                   | no       | Requests allowed per window and client IP, at least 1                                          |
| `RATE_LIMIT_WINDOW_MS` | `60000`                                 | no       | Window length in milliseconds, at least 1000                                                   |

## Headers

| Header                         | Value                                 | When            |
| ------------------------------ | ------------------------------------- | --------------- |
| `X-Content-Type-Options`       | `nosniff`                             | always          |
| `X-Frame-Options`              | `DENY`                                | always          |
| `Referrer-Policy`              | `no-referrer`                         | always          |
| `Cross-Origin-Opener-Policy`   | `same-origin`                         | always          |
| `Cross-Origin-Resource-Policy` | `same-site`                           | always          |
| `Strict-Transport-Security`    | `max-age=31536000; includeSubDomains` | production only |

There is no `Content-Security-Policy` by default. The API returns JSON, and the `/docs` page loads Scalar from a CDN, which a strict policy would block.

**Change**

To add a policy, set it in `securityHeaders` and allow the CDN the docs page uses:

```ts
set.headers['content-security-policy'] = "default-src 'none'; frame-ancestors 'none'"
```

**Verify**

```bash
curl -si localhost:3000/nope | grep -iE 'x-content-type-options|x-frame-options'
```

Expected: `nosniff` and `DENY`.

**Gotchas**

- `Strict-Transport-Security` is sent only when `NODE_ENV=production`; serve production over HTTPS.
- A CSP that blocks `cdn.jsdelivr.net` breaks the `/docs` UI.

## CORS

Cookie sessions need `credentials: true`, and browsers refuse credentials with a wildcard origin. Every allowed frontend is therefore listed explicitly.

**Change**

Add the frontend origin (scheme, host and port, no path or trailing slash):

```bash
CORS_ORIGINS=http://localhost:5173,https://app.example.com
```

The plugin allows the `Content-Type`, `Authorization`, `X-Request-Id` and `X-Api-Key` request headers and exposes `X-Request-Id`. Preflight results are cached for 10 minutes.

**Verify**

```bash
curl -si -X OPTIONS localhost:3000/ -H 'origin: https://app.example.com' -H 'access-control-request-method: GET' | grep -i access-control-allow
```

Expected: `access-control-allow-origin: https://app.example.com` and `access-control-allow-credentials: true`.

**Gotchas**

- `CORS_ORIGINS=*` stops the app at startup with `CORS_ORIGINS must list explicit origins`.
- Each entry must be an origin: `https://app.example.com/` or `https://app.example.com/path` is rejected.
- The frontend must send `credentials: 'include'` for cookies to reach the API.

## Rate limiting

[`elysia-rate-limit`](https://github.com/rayriffy/elysia-rate-limit) counts requests per client IP in memory. Allowed responses carry `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset`. Over the limit, the API answers `429` with `{ "error": { "code": "RATE_LIMITED", "message": "Too many requests", "requestId": "..." } }` and `Retry-After` set to the window length in seconds, an upper bound on the wait.

**Change**

Behind a reverse proxy or load balancer, every request comes from the proxy's IP. Set `TRUST_PROXY=true` so the limiter reads the first `X-Forwarded-For` entry instead:

```bash
TRUST_PROXY=true
RATE_LIMIT_MAX=300
RATE_LIMIT_WINDOW_MS=60000
```

A stricter limit for some routes uses a second instance on a group (`docs/snippets/security-1.ts`):

```ts
import { Elysia } from 'elysia'
import { rateLimit } from 'elysia-rate-limit'

export const app = new Elysia().group('/api/auth', (group) =>
	group.use(
		rateLimit({
			max: 10,
			duration: 60_000,
			scoping: 'scoped',
			generator: (request, server) => server?.requestIP(request)?.address ?? 'unknown',
		}),
	),
)
```

**Verify**

```bash
for i in $(seq 1 101); do curl -s -o /dev/null -w '%{http_code}\n' localhost:3000/; done | sort | uniq -c
```

Expected: 100 responses with `200` and 1 with `429` (with the defaults).

**Gotchas**

- Never set `TRUST_PROXY=true` when clients reach the app directly: anyone could send a fake `X-Forwarded-For` and get a fresh bucket.
- Counters live in process memory. Several instances each count separately; a shared limit needs a shared store such as Redis, passed through the `context` option of [elysia-rate-limit](https://github.com/rayriffy/elysia-rate-limit).
- Unknown routes (404) are not counted.

## Production checklist

- [ ] `NODE_ENV=production` (enables `Strict-Transport-Security`).
- [ ] The app is served over HTTPS and `APP_URL` starts with `https://`.
- [ ] `CORS_ORIGINS` lists only the real frontend origins.
- [ ] `TRUST_PROXY=true` only if a reverse proxy sets `X-Forwarded-For`, and the app is not reachable around it.
- [ ] `RATE_LIMIT_ENABLED=true` with limits sized for real traffic.

## Customizing

| Change                     | Where                                                             |
| -------------------------- | ----------------------------------------------------------------- |
| Add or change a header     | `src/http/plugins/security-headers.ts`                            |
| Allowed or exposed headers | `src/http/plugins/cors.ts`                                        |
| Rate-limit key or response | `generator` / `errorResponse` in `src/http/plugins/rate-limit.ts` |

## Removing

Delete the plugin file and its `.use(...)` line in `src/app.ts`. For CORS and rate limiting, also remove the variables from `src/config/env.ts`, `.env.example`, `.env.test.example` and the [environment reference](../reference/env-vars.md), then `bun remove @elysia/cors` or `bun remove elysia-rate-limit`.

## Troubleshooting

| Symptom                                             | Cause                                                                | Fix                                                    |
| --------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------ |
| Browser: `blocked by CORS policy` on preflight      | The frontend origin is not in `CORS_ORIGINS`, or has a path or slash | Add the exact origin, e.g. `https://app.example.com`   |
| Browser: cookies are not sent                       | The request does not use `credentials: 'include'`                    | Set it in `fetch` or the client                        |
| Everyone gets `429` at the same time behind a proxy | `TRUST_PROXY=false`, so all requests share the proxy's IP            | Set `TRUST_PROXY=true` behind a trusted proxy          |
| Tests hit `429`                                     | `RATE_LIMIT_ENABLED=true` in `.env.test`                             | Keep `RATE_LIMIT_ENABLED=false` in `.env.test.example` |

## References

- [@elysia/cors](https://elysiajs.com/plugins/cors)
- [elysia-rate-limit](https://github.com/rayriffy/elysia-rate-limit)
- [OWASP HTTP security response headers](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html)
- [MDN: CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)
