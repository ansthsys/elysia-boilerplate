# Choices

The opinions this project takes, why, and how to opt out. Each one is a default, not a lock: the opt-out names the files to change. One rule sits under all of them: official libraries are used directly, with no wrappers, registries or driver layers, and variations live in the docs as recipes.

| Area        | Choices                                                                                                                                                              |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Data        | [PostgreSQL only](#postgresql-only), [Drizzle on Bun SQL](#drizzle-on-bun-sql)                                                                                       |
| Code layout | [Four-file modules](#four-file-modules), [Functions, not classes](#functions-not-classes), [`#` import aliases](#-import-aliases)                                    |
| HTTP        | [Envelope and error models](#envelope-and-per-status-error-models), [No CSP by default](#no-csp-by-default)                                                          |
| Elysia 2    | [TypeBox adapter](#typebox-adapter-isolation), [Codemod-safe style](#codemod-safe-style)                                                                             |
| Services    | [SMTP](#smtp-instead-of-a-provider-sdk), [Awaited auth emails](#awaited-auth-emails), [pg-boss](#pg-boss-for-jobs), [Bun built-ins](#bun-built-ins-for-s3-and-redis) |
| Config      | [Env without a schema library](#env-parsing-without-a-schema-library), [Logs to stdout](#logs-to-stdout-only)                                                        |
| Project     | [Examples in `src/modules`](#examples-in-srcmodules), [Pre-commit hook](#pre-commit-hook), [Long-running first](#long-running-first)                                 |

## PostgreSQL only

- **Choice:** one database engine, PostgreSQL 17, for app data, auth tables and the job queue.
- **Why:** one backup, one connection string and one set of migrations; pg-boss and transactional enqueue need Postgres.
- **Opt-out:** [Switch database](../recipes/switch-database.md) for MySQL or SQLite (the job queue then needs another backend).

## Drizzle on Bun SQL

- **Choice:** Drizzle ORM with `drizzle-orm/bun-sql`; one `new SQL()` client is shared by Drizzle, Better Auth and pg-boss.
- **Why:** no `pg` or `postgres` driver dependency, one pool to size, and jobs can be enqueued in the same transaction as the data.
- **Opt-out:** replace `src/infra/db/client.ts` with another Drizzle driver; the schema and queries stay.

## Four-file modules

- **Choice:** `index.ts` (controller), `model.ts` (schemas), `service.ts` (rules), `repository.ts` (queries). Documented, not enforced. Tiny modules skip files: `health` has no repository, `realtime` no repository or model.
- **Why:** HTTP, rules and queries change for different reasons; the same layout in every module makes code easy to find.
- **Opt-out:** merge files in a module; nothing checks the layout. [New module](../recipes/new-module.md) shows the full shape.

## Functions, not classes

- **Choice:** services and repositories export plain functions (`import * as PostService from './service'`).
- **Why:** no instances to wire, tree-shakable, and easy to call from jobs and tests.
- **Opt-out:** classes work the same way with Elysia; keep the controller rules (inline handlers, object-literal hooks).

## Envelope and per-status error models

- **Choice:** success is `{ data }` (plus `meta` for lists); every error is `{ error: { code, message, details?, requestId } }`, with one OpenAPI model per status.
- **Why:** clients handle one shape; generated clients and OpenAPI show the exact error codes per route.
- **Opt-out:** change `src/http/responses.ts`, `src/http/schemas/envelope.ts` and the error handler together. [Validation and errors](../guides/validation-and-errors.md).

## `#` import aliases

- **Choice:** `package.json#imports` maps `#config/env`, `#http/...`, `#infra/...` to `src/`; relative imports only inside a module folder.
- **Why:** a Node and Bun standard with no bundler config, and paths that survive moving files.
- **Opt-out:** use relative imports. On Vercel, `server.ts` re-exports the bundled app so the function does not depend on alias resolution ([Vercel](../deployment/vercel.md#why-serverts-exists)).

## TypeBox adapter isolation

- **Choice:** `@sinclair/typebox` and `drizzle-typebox` are imported only in `src/infra/db/typebox.ts`; everything else uses `t` from `elysia`.
- **Why:** Elysia 2 moves to `typebox` 1.x, so no model imports a TypeBox generation directly. `drizzle-typebox` has no `typebox` 1.x release yet, so the upgrade still rewrites the table-derived schemas in each `model.ts` ([Upgrade to Elysia 2 → step 5](../upgrading/elysia-v2.md#5-typebox-adapter)).
- **Opt-out:** import TypeBox where you need it, and accept a wider Elysia 2 upgrade.

## Codemod-safe style

- **Choice:** inline handlers with object-literal hooks, the macro object form, `status()` for non-200 success, `instanceof` checks in `onError`, no `.mount()` of Elysia instances.
- **Why:** the official `@elysia/codemod` upgrades this style to Elysia 2 automatically; other styles leave manual work.
- **Opt-out:** any valid Elysia 1.4 style works; expect more manual steps in the Elysia 2 upgrade.

## No CSP by default

- **Choice:** the security headers plugin sets `nosniff`, `DENY` framing, `no-referrer`, COOP/CORP and HSTS in production, but no `Content-Security-Policy`.
- **Why:** the API returns JSON; a CSP protects HTML pages and would break the Scalar docs UI.
- **Opt-out:** add `content-security-policy` in `src/http/plugins/security-headers.ts` when the app serves HTML. [Security](../guides/security.md).

## SMTP instead of a provider SDK

- **Choice:** Nodemailer over SMTP, Mailpit in development, console output when `SMTP_HOST` is empty.
- **Why:** every provider speaks SMTP, so switching providers is an env change; no vendor SDK in the core.
- **Opt-out:** [Swap email provider](../recipes/swap-email-provider.md) for an SDK (batch APIs, provider templates).

## Awaited auth emails

- **Choice:** verification and password-reset emails are sent with `await sendMail(...)` inside the Better Auth callbacks.
- **Why:** a failed send surfaces as an error to the user instead of a silently missing email; it works on serverless too.
- **Opt-out:** enqueue them with a job instead ([Email](../guides/email.md)).

## pg-boss for jobs

- **Choice:** pg-boss on the existing PostgreSQL for queues, retries and schedules; not a Redis queue (BullMQ).
- **Why:** no extra service, jobs enqueue in the same transaction as the data, and Postgres is already backed up.
- **Opt-out:** remove the jobs example ([Remove an example](../recipes/remove-an-example.md)); a Redis queue fits very high job volume.

## Bun built-ins for S3 and Redis

- **Choice:** Bun's `S3Client` and `RedisClient`; no `@aws-sdk/*` or `ioredis`.
- **Why:** zero dependencies, native speed, and the same `Bun.file`-like API for local and S3 files.
- **Opt-out:** use the AWS SDK or `ioredis` in `src/infra/storage.ts` or `src/infra/redis.ts` for features Bun lacks (multipart control, cluster mode). [Storage](../guides/storage.md).

## Env parsing without a schema library

- **Choice:** `src/config/env.ts` parses `process.env` with small typed helpers and reports every invalid value in one startup error.
- **Why:** no dependency, readable rules, and the only reader of `process.env` stays one short file.
- **Opt-out:** replace the helpers with a schema library; keep the single module and the exported `env` object.

## Logs to stdout only

- **Choice:** pino writes JSON lines to stdout; `pino-pretty` only in development.
- **Why:** every platform collects stdout; files and transports in the app add rotation and backpressure problems.
- **Opt-out:** add a pino transport in `src/infra/logger.ts`. [Logging](../guides/logging.md).

## Examples in `src/modules`

- **Choice:** posts, categories, files, admin, notifications, audit, realtime, jobs and cache live next to the core as working code with tests.
- **Why:** real, tested code shows the patterns better than snippets; one recipe removes them.
- **Opt-out:** [Remove an example](../recipes/remove-an-example.md), one at a time or all at once.

## Pre-commit hook

- **Choice:** husky runs lint-staged, which runs `biome check --write` on staged files only.
- **Why:** lint-staged sets unstaged lines aside, so a partially staged file never commits lines you did not stage (Biome's own `--staged` does); typecheck and tests stay in CI to keep commits fast.
- **Opt-out:** `HUSKY=0` or `git commit --no-verify`, or remove both packages ([Scripts → Git hooks](scripts.md#git-hooks)).

## Long-running first

- **Choice:** the primary target is a long-running Bun server (Docker, a platform, systemd); Vercel is secondary.
- **Why:** jobs, WebSocket, local storage and connection pools need a process that stays up.
- **Opt-out:** [Vercel](../deployment/vercel.md) for request/response APIs. [Deployment overview](../deployment/overview.md).
