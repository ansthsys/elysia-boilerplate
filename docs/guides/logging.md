# Logging

The app writes structured logs with [pino](https://getpino.io): one access line per request and one error line per unhandled failure, both carrying the request id. Logs go to stdout; collecting and storing them is the platform's job. This is core.

| Option                       | Use when                           | You change                       | Details                         |
| ---------------------------- | ---------------------------------- | -------------------------------- | ------------------------------- |
| stdout JSON (default)        | production, containers, CI         | nothing                          | [Log schema](#log-schema)       |
| Pretty output in development | reading logs in a terminal         | nothing (`NODE_ENV=development`) | [How it works](#how-it-works)   |
| Shipping to a log backend    | you need search, retention, alerts | the platform's log collector     | [Shipping logs](#shipping-logs) |

## How it works

```mermaid
flowchart LR
  A[Request] --> B["onRequest: X-Request-Id"]
  B --> C[Route]
  C -- throws unknown error --> D["error log (err, requestId)"]
  C --> E["onAfterResponse: access log"]
  E --> F[stdout]
  D --> F
```

| File                                 | Role                                                                  |
| ------------------------------------ | --------------------------------------------------------------------- |
| `src/infra/logger.ts`                | the pino `logger`, its base fields and redaction (`loggerOptions`)    |
| `src/http/plugins/request-logger.ts` | request id, `X-Request-Id` header, access log, `requestIdOf(request)` |
| `src/http/plugins/error-handler.ts`  | adds `requestId` to error bodies and logs unhandled errors            |

In development, output goes through `pino-pretty` as one line per entry. In `test` and `production`, it is raw JSON.

## Configuration

| Variable    | Default                                | Required | Description                                                    |
| ----------- | -------------------------------------- | -------- | -------------------------------------------------------------- |
| `LOG_LEVEL` | `info` (`silent` when `NODE_ENV=test`) | no       | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent` |

## Log schema

| Field                                  | Present on     | Example                                      |
| -------------------------------------- | -------------- | -------------------------------------------- |
| `level`                                | every line     | `30` (info), `50` (error)                    |
| `time`                                 | every line     | `2026-01-01T12:00:00.000Z`                   |
| `service`                              | every line     | `elysia-boilerplate` (`package.json` name)   |
| `version`                              | every line     | `0.1.0` (`package.json` version)             |
| `env`                                  | every line     | `production`                                 |
| `msg`                                  | every line     | `request completed`                          |
| `requestId`                            | request, error | `0193f0c2-...`                               |
| `method`                               | request        | `GET`                                        |
| `route`                                | request        | `/api/posts/:id` (`null` for unknown routes) |
| `path`                                 | request        | `/api/posts/0193...`                         |
| `status`                               | request        | `200`                                        |
| `durationMs`                           | request        | `12`                                         |
| `userId`                               | request        | the signed-in user (added with auth)         |
| `err.type`, `err.message`, `err.stack` | error          | `Error`, `connection refused`, ...           |

## Levels policy

| Level   | Use for                                       | Example                                  |
| ------- | --------------------------------------------- | ---------------------------------------- |
| `fatal` | the process cannot continue                   | migrations failed at startup             |
| `error` | an unexpected failure a person should look at | `unhandled error` from the error handler |
| `warn`  | a degraded but handled situation              | a retry, a fallback transport            |
| `info`  | normal lifecycle and one line per request     | `request completed`, `server listening`  |
| `debug` | details useful while diagnosing               | a computed value, a branch taken         |
| `trace` | very noisy internals                          | rarely used                              |

Client errors (4xx, validation) are not logged at `error`: the access line already records their status.

## What is never logged

- Values at these paths are replaced by `[REDACTED]`: `password`, `token`, `secret`, `apiKey`, `headers.authorization`, `headers.cookie`, `headers["x-api-key"]`, at the top level and one level deep.
- The access log never includes request bodies, query strings or headers.
- Personal data such as emails: log `userId`, never the email.

**Verify**

```bash
bun test test/request-logger.test.ts
```

Expected: `redacts secrets` passes.

## Correlation

Every response carries `X-Request-Id`. An incoming `X-Request-Id` matching `^[A-Za-z0-9._-]{1,128}$` is reused; anything else is replaced by a new UUID v7. Error bodies include the same value as `error.requestId`.

**Change**

Send the header from a frontend or a proxy to follow one request across systems:

```ts
await fetch('/api/posts', { headers: { 'X-Request-Id': crypto.randomUUID() } })
```

```nginx
proxy_set_header X-Request-Id $request_id;
```

**Verify**

```bash
curl -si localhost:3000/nope -H 'x-request-id: abc-123' | grep -i x-request-id
```

Expected: `x-request-id: abc-123`.

**Gotchas**

- `requestIdOf(request)` returns the id inside handlers and plugins; read it there instead of the header.
- Background jobs: pass `requestIdOf(request)` from the controller when queueing on behalf of a request (`queueMail(to, message, requestId)`); the worker's `job completed` line then carries the same `requestId`.
- CORS must expose `X-Request-Id` for browsers to read it (the CORS plugin does).

## Shipping logs

The app only writes to stdout. Each platform collects it:

| Platform   | How stdout is collected                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------------------------ |
| Docker     | [logging drivers](https://docs.docker.com/engine/logging/configure/) (`json-file`, `local`, `fluentd`, ...)  |
| Kubernetes | [node-level agents](https://kubernetes.io/docs/concepts/cluster-administration/logging/) read container logs |
| Railway    | [built-in log explorer](https://docs.railway.com/guides/logs)                                                |
| Fly.io     | [log shipping](https://fly.io/docs/monitoring/logging-overview/)                                             |
| Vercel     | [log drains](https://vercel.com/docs/drains)                                                                 |

| Backend        | Link                                                                                               |
| -------------- | -------------------------------------------------------------------------------------------------- |
| Grafana Loki   | [grafana.com/docs/loki](https://grafana.com/docs/loki/latest/)                                     |
| Datadog        | [docs.datadoghq.com/logs](https://docs.datadoghq.com/logs/)                                        |
| AWS CloudWatch | [CloudWatch Logs](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/)                       |
| Better Stack   | [betterstack.com/docs/logs](https://betterstack.com/docs/logs/)                                    |
| Elasticsearch  | [Elastic Observability](https://www.elastic.co/guide/en/observability/current/logs-checklist.html) |

Because every line is JSON with `requestId`, any of them can filter one request end to end.

## Tracing and error tracking (optional)

<details>
<summary>OpenTelemetry and Sentry (not included)</summary>

**OpenTelemetry** with the official plugin:

```ts
import { opentelemetry } from '@elysia/opentelemetry'

app.use(opentelemetry({ serviceName: 'elysia-boilerplate' }))
```

Configure the exporter through the standard `OTEL_*` variables. See [Elysia: OpenTelemetry](https://elysiajs.com/patterns/opentelemetry).

**Sentry** for error tracking:

```ts
import * as Sentry from '@sentry/bun'

Sentry.init({ dsn: env.SENTRY_DSN })
```

Call `Sentry.captureException(error)` next to the `unhandled error` log line in the error handler. See [Sentry for Bun](https://docs.sentry.io/platforms/javascript/guides/bun/).

</details>

## Customizing

| Change              | Where                                                                        |
| ------------------- | ---------------------------------------------------------------------------- |
| Log level           | `LOG_LEVEL` in `.env`                                                        |
| Extra base fields   | `base` in `loggerOptions` (`src/infra/logger.ts`), e.g. a region             |
| More redacted paths | `redact.paths` in `loggerOptions`                                            |
| Log inside code     | `import { logger } from '#infra/logger'`, then `logger.info({ ... }, 'msg')` |

## Troubleshooting

| Symptom                                | Cause                                     | Fix                                                       |
| -------------------------------------- | ----------------------------------------- | --------------------------------------------------------- |
| No logs during `bun test`              | `LOG_LEVEL` defaults to `silent` in tests | Run `LOG_LEVEL=debug bun test`                            |
| Logs are not JSON in a container       | `NODE_ENV` is not `production`            | Set `NODE_ENV=production`                                 |
| `unable to determine transport target` | `pino-pretty` missing in development      | Run `bun install` (it is a dev dependency)                |
| A secret shows up in a log line        | Its path is not in `redact.paths`         | Add the path, then `bun test test/request-logger.test.ts` |

## References

- [pino](https://getpino.io/#/docs/api)
- [pino redaction](https://getpino.io/#/docs/redaction)
- [pino-pretty](https://github.com/pinojs/pino-pretty)
- [Elysia: lifecycle](https://elysiajs.com/essential/life-cycle)
