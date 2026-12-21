# Environment variables

Every variable the app reads, grouped by area. Bun loads them from `.env` and `.env.<NODE_ENV>`; `src/config/env.ts` is the only module that parses them, and it reports every invalid value together in one startup error.

`.env.example` lists every variable with its default. `.env.test.example` holds the values used by `bun test` and CI. See [Configuration](../getting-started/configuration.md) for the load order.

## App

| Variable   | Default                 | Required        | Description                                                         |
| ---------- | ----------------------- | --------------- | ------------------------------------------------------------------- |
| `NODE_ENV` | `development`           | no              | `development`, `test` or `production`                               |
| `HOST`     | `0.0.0.0`               | no              | Interface the server binds to                                       |
| `PORT`     | `3000`                  | no              | Port the server listens on, 1–65535                                 |
| `APP_NAME` | `Elysia Boilerplate`    | no              | Display name used in API info and generated documentation           |
| `APP_URL`  | `http://localhost:3000` | production: yes | Public base URL, without a trailing slash; `https://` in production |

## Logging

| Variable    | Default                                | Required | Description                                                    |
| ----------- | -------------------------------------- | -------- | -------------------------------------------------------------- |
| `LOG_LEVEL` | `info` (`silent` when `NODE_ENV=test`) | no       | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent` |

## HTTP

| Variable               | Default                                          | Required | Description                                                                                    |
| ---------------------- | ------------------------------------------------ | -------- | ---------------------------------------------------------------------------------------------- |
| `CORS_ORIGINS`         | `http://localhost:5173`                          | no       | Comma-separated origins allowed with credentials; `*` is rejected                              |
| `TRUST_PROXY`          | `false`                                          | no       | `true` reads the client IP from the first `X-Forwarded-For` entry; only behind a reverse proxy |
| `RATE_LIMIT_ENABLED`   | `true` (`false` in `.env.test.example`)          | no       | Turns the per-IP rate limiter on or off                                                        |
| `RATE_LIMIT_MAX`       | `100`                                            | no       | Requests per window and client IP, at least 1                                                  |
| `RATE_LIMIT_WINDOW_MS` | `60000`                                          | no       | Window length in milliseconds, at least 1000                                                   |
| `OPENAPI_ENABLED`      | `true` outside production, `false` in production | no       | Serves the OpenAPI document at `/docs/json` and the Scalar UI at `/docs`                       |

## Database

| Variable       | Default | Required | Description                                                                                                                                                  |
| -------------- | ------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL` | —       | yes      | PostgreSQL connection URL (`postgres://` or `postgresql://`); add `?sslmode=require` for managed providers. In tests the database name must end with `_test` |

## Auth

| Variable                          | Default | Required                | Description                                                                                                                            |
| --------------------------------- | ------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `AUTH_ENABLED`                    | `true`  | no                      | `false` turns off Better Auth: `/api/auth/*` answers 404                                                                               |
| `BETTER_AUTH_SECRET`              | —       | yes when `AUTH_ENABLED` | Signs sessions and tokens; at least 32 characters (`openssl rand -base64 32`). The `.env.example` value is rejected in production      |
| `AUTH_REQUIRE_EMAIL_VERIFICATION` | `false` | no                      | Users must verify their email before signing in; a verification email is sent on sign-up. In production it requires `SMTP_HOST`        |
| `ADMIN_ENABLED`                   | `true`  | no                      | Roles, admin endpoints and `role` / `permission` guards; `false` hides them (404) and makes `can()` return `false`                     |
| `API_KEYS_ENABLED`                | `false` | no                      | Better Auth API keys: `auth: true` routes also accept a valid `X-Api-Key` header                                                       |
| `GITHUB_CLIENT_ID`                | —       | no                      | GitHub OAuth app client ID; set together with the secret to enable GitHub sign-in. Callback URL: `${APP_URL}/api/auth/callback/github` |
| `GITHUB_CLIENT_SECRET`            | —       | no                      | GitHub OAuth app client secret; set together with the ID                                                                               |

## Mail

| Variable        | Default                                   | Required                                | Description                                                                                                                                      |
| --------------- | ----------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `MAIL_FROM`     | `Elysia Boilerplate <no-reply@localhost>` | production: yes when `SMTP_HOST` is set | Sender, `Name <address>` or an address. In production the domain must be yours (not `localhost`, `example.*`, `resend.dev`, `*.test`, `*.local`) |
| `MAIL_REPLY_TO` | —                                         | no                                      | Reply-to address                                                                                                                                 |
| `SMTP_HOST`     | —                                         | no                                      | SMTP server; empty prints emails to the console. `.env.example` points to Mailpit (`localhost`)                                                  |
| `SMTP_PORT`     | `587`                                     | no                                      | SMTP port (`1025` for Mailpit, `465` for implicit TLS)                                                                                           |
| `SMTP_SECURE`   | `false`                                   | no                                      | `true` for implicit TLS (usually port 465); `false` uses STARTTLS when offered                                                                   |
| `SMTP_USER`     | —                                         | no                                      | SMTP user name                                                                                                                                   |
| `SMTP_PASSWORD` | —                                         | when `SMTP_USER` is set                 | SMTP password or provider API key                                                                                                                |

## Storage

| Variable                | Default     | Required                | Description                                                         |
| ----------------------- | ----------- | ----------------------- | ------------------------------------------------------------------- |
| `STORAGE_PATH`          | `./storage` | no                      | Folder for local storage (git-ignored); `./storage/test` in tests   |
| `STORAGE_MAX_FILE_SIZE` | `5m`        | no                      | Upload size limit: bytes with an optional `k` or `m` suffix         |
| `S3_BUCKET`             | —           | no                      | Bucket name; empty means local storage                              |
| `S3_REGION`             | `us-east-1` | no                      | Region (`auto` for Cloudflare R2)                                   |
| `S3_ENDPOINT`           | —           | no                      | Endpoint URL for non-AWS services (R2, MinIO, Spaces, B2, Supabase) |
| `S3_ACCESS_KEY_ID`      | —           | when `S3_BUCKET` is set | Access key                                                          |
| `S3_SECRET_ACCESS_KEY`  | —           | when `S3_BUCKET` is set | Secret key                                                          |

## Jobs

| Variable               | Default | Required | Description                                                                                                     |
| ---------------------- | ------- | -------- | --------------------------------------------------------------------------------------------------------------- |
| `JOBS_IN_PROCESS`      | `true`  | no       | The server runs the pg-boss workers and schedules; `false` when `bun run worker` runs them separately (example) |
| `POSTS_DIGEST_ENABLED` | `false` | no       | Weekday 08:00 UTC email to admins about posts pending review (example)                                          |

## Cache

| Variable    | Default | Required | Description                                                                  |
| ----------- | ------- | -------- | ---------------------------------------------------------------------------- |
| `REDIS_URL` | —       | no       | `redis://` or `rediss://` URL; empty disables the posts list cache (example) |

## Platform

| Variable | Default | Required | Description                                                                                                  |
| -------- | ------- | -------- | ------------------------------------------------------------------------------------------------------------ |
| `VERCEL` | —       | no       | Set by Vercel; when present, `src/index.ts` exports the app without calling `listen`. Do not set it yourself |
