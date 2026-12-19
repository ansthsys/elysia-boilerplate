# Add an Elysia plugin

## Goal

Register an official `@elysia/*` plugin the same way the core plugins are registered: configured in `src/http/plugins/<name>.ts`, used once in `src/app.ts`, switchable by env when it is optional. The worked example is [`@elysia/server-timing`](https://elysiajs.com/plugins/server-timing) behind `SERVER_TIMING_ENABLED`; it is shown here, not added to the code.

| Plugin                                   | Typical use                                     |
| ---------------------------------------- | ----------------------------------------------- |
| `@elysia/server-timing` (this recipe)    | `Server-Timing` header with lifecycle durations |
| `@elysia/static`                         | serve a folder of static files                  |
| `@elysia/jwt`, `@elysia/bearer`          | stateless tokens next to Better Auth sessions   |
| `@elysia/html`                           | HTML or JSX responses                           |
| `@elysia/graphql-yoga`, `@elysia/apollo` | a GraphQL endpoint                              |
| `@elysia/opentelemetry`                  | traces exported to an OpenTelemetry collector   |
| `@elysia/cron`                           | in-process cron on a single instance            |

## Steps

### 1. Install the version for Elysia 1.4

Every `@elysia/*` plugin publishes a `1.4.x` line for Elysia 1.4 (`latest`) and `2.x` for Elysia 2. Check the peer range, then install the exact version:

```bash
npm view @elysia/server-timing@latest version peerDependencies.elysia
bun add --exact @elysia/server-timing@1.4.1
```

### 2. Configure it in `src/http/plugins/<name>.ts`

The file holds configuration only, like `cors.ts`:

```ts
import { serverTiming } from '@elysia/server-timing'
import { env } from '#config/env'

export const serverTimingPlugin = serverTiming({ enabled: env.SERVER_TIMING_ENABLED })
```

### 3. Add the env variable if it is switchable

`SERVER_TIMING_ENABLED: bool('SERVER_TIMING_ENABLED', false)` in `src/config/env.ts`, the same default in `.env.example` and `.env.test.example`, and a row in the [environment reference](../reference/env-vars.md).

### 4. Register it in `src/app.ts`

Plugins that add hooks go before the routes they affect; hooks registered after a route do not apply to it. `server-timing` measures the whole lifecycle, so it goes first:

```ts
export const app = new Elysia({ name: 'app' }).use(serverTimingPlugin).use(securityHeaders)
// ...the rest unchanged
```

### 5. Test, document, list it

- A test only if users rely on the behavior, for example `it('adds a Server-Timing header when enabled')` with a subprocess fixture ([Testing](../guides/testing.md)).
- A line in the guide that owns the area (here [Logging](../guides/logging.md)), a row in [feature coverage](../reference/feature-coverage.md), and the CHANGELOG entry in the boilerplate repository.

## Verify

```bash
SERVER_TIMING_ENABLED=true bun dev
curl -sI http://localhost:3000/health | grep -i server-timing
```

Expected: `server-timing: request;dur=..., total;dur=...`. Then run `bun run lint && bun run typecheck && bun test`.

## Capabilities not wired in

Elysia features this project documents but does not use. Each works on Elysia 1.4 without changes elsewhere.

| Capability         | Status and notes                                                                                                                                                    | Official docs                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Cookies            | Better Auth sets and reads the session cookie. For other cookies, use `cookie` from the context with a `cookie: t.Cookie({...})` schema and a `secrets` signing key | [Cookie](https://elysiajs.com/patterns/cookie)                          |
| Groups and guards  | modules use a `prefix` and guard macros. `.guard({ query })` merges its schema into every route in its scope; prefer one schema per route for clear OpenAPI output  | [Guard](https://elysiajs.com/essential/validation#guard)                |
| Static files       | `@elysia/static`; serve a frontend build from a CDN or the frontend's own host when you can                                                                         | [Static](https://elysiajs.com/plugins/static)                           |
| JWT and bearer     | `@elysia/jwt` signs tokens and `@elysia/bearer` reads them; Better Auth's `bearer` and API keys cover most needs ([New auth plugin](new-auth-plugin.md))            | [JWT](https://elysiajs.com/plugins/jwt)                                 |
| HTML and JSX       | `@elysia/html` for server-rendered pages; this API returns JSON                                                                                                     | [HTML](https://elysiajs.com/plugins/html)                               |
| GraphQL            | `@elysia/graphql-yoga` or `@elysia/apollo` on their own path; auth through the context                                                                              | [GraphQL Yoga](https://elysiajs.com/plugins/graphql-yoga)               |
| Server timing      | this recipe                                                                                                                                                         | [Server Timing](https://elysiajs.com/plugins/server-timing)             |
| OpenTelemetry      | `@elysia/opentelemetry`; see [Logging → Tracing](../guides/logging.md#tracing-and-error-tracking-optional)                                                          | [OpenTelemetry](https://elysiajs.com/plugins/opentelemetry)             |
| Trace              | `.trace()` measures each lifecycle event; `server-timing` and OpenTelemetry are built on it                                                                         | [Trace](https://elysiajs.com/patterns/trace)                            |
| Cron               | `@elysia/cron` runs in every instance; pg-boss schedules run once per cluster                                                                                       | [Cron](https://elysiajs.com/plugins/cron)                               |
| Streaming and SSE  | a generator handler streams; `sse()` sends Server-Sent Events                                                                                                       | [Stream](https://elysiajs.com/essential/handler#stream)                 |
| Mount              | `.mount('/path', handler)` for a third-party fetch handler (Hono, a GraphQL server). Never mount an Elysia instance: use `.use()`                                   | [Mount](https://elysiajs.com/patterns/mount)                            |
| AOT and precompile | ahead-of-time compilation is on by default; `precompile: true` compiles every route at startup instead of on first request                                          | [Configuration](https://elysiajs.com/patterns/configuration#precompile) |

## Gotchas

- Install the `1.4.x` line: the `2.x` plugins need Elysia 2 and fail to type against 1.4.
- Give a plugin built with `new Elysia()` a `name` so it is applied once when several modules use it.
- A plugin that registers its own `onError` must come before `errorHandler`, which ends the error chain (see `rateLimitPlugin` in `src/app.ts`).
