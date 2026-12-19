# Feature coverage

Every Elysia capability and boilerplate feature has a status: **core** (always present), **example** (removable), **docs** (documented, not wired) or **excluded** (not supported, with the reason).

| Area | Feature | Status | Where | Test | Docs | Opt-out |
| ---- | ------- | ------ | ----- | ---- | ---- | ------- |

## Pending rows

<!-- Rows added by issues before #38; #38 merges them into the table. -->

| Core | Environment configuration | core | src/config/env.ts | test/env.test.ts | docs/reference/env-vars.md | — |
| Core | Validation (TypeBox via t) | core | src/http/schemas, modules/*/model.ts | test/error-handler.test.ts | docs/guides/validation-and-errors.md | — |
| Core | Error handling | core | src/http/plugins/error-handler.ts | test/error-handler.test.ts | docs/guides/validation-and-errors.md | replace plugin |
| Core | Logging (pino, request id) | core | src/infra/logger.ts, src/http/plugins/request-logger.ts | test/request-logger.test.ts | docs/guides/logging.md | LOG_LEVEL=silent |
| Docs-only | OpenTelemetry / Sentry | docs | docs/guides/logging.md | — | docs/guides/logging.md | add the plugin |
| Core | Security headers | core | src/http/plugins/security-headers.ts | test/security.test.ts | docs/guides/security.md | remove plugin |
| Core | CORS (@elysia/cors) | core | src/http/plugins/cors.ts | test/security.test.ts | docs/guides/security.md | CORS_ORIGINS |
| Core | Rate limiting (elysia-rate-limit) | core | src/http/plugins/rate-limit.ts | test/security.test.ts | docs/guides/security.md | RATE_LIMIT_ENABLED=false |
| Core | OpenAPI + Scalar (@elysia/openapi) | core | src/http/plugins/openapi.ts | test/openapi.test.ts | docs/guides/openapi.md | OPENAPI_ENABLED=false |
| Core | Health check | core | src/modules/health | test/health.test.ts | docs/deployment/overview.md | — |
| Core | Graceful shutdown | core | src/index.ts | test/entry.test.ts | docs/deployment/overview.md | — |
| Core | Eden Treaty typing | core | src/client.ts | test/client.test.ts + maintainer consumers job | docs/guides/client-typing.md | use OpenAPI types |
| Core | Drizzle ORM on Bun SQL (PostgreSQL) | core | src/infra/db | test/db.test.ts | docs/guides/database.md | — |
| Core | Testing (bun test + Eden + disposable DB) | core | test/ | all | docs/guides/testing.md | — |
| Core | Table-derived schemas (drizzle-typebox) | core | src/infra/db/typebox.ts | test/posts.test.ts | docs/recipes/new-table.md | write schemas by hand |
| Docs-only | MySQL / SQLite | docs | docs/recipes/switch-database.md | — | docs/recipes/switch-database.md | follow the recipe |
| Docs-only | Database backups | docs | docs/deployment/database-backups.md | — | docs/deployment/database-backups.md | — |
| Core | Better Auth email/password | core | src/infra/auth/index.ts | test/auth.test.ts | docs/guides/auth.md | AUTH_ENABLED=false |
| Core | Cookie sessions | core | src/infra/auth/index.ts | test/auth.test.ts | docs/guides/auth.md | — |
| Core | Macros (auth/role/permission guards) | core | src/http/plugins/auth-guard.ts | test/guards.test.ts | docs/guides/auth.md | remove the macro option |
| Core | Lifecycle (onRequest/onAfterResponse/resolve) | core | src/http/plugins | test/request-logger.test.ts | docs/guides/logging.md | — |
| Core | Better Auth admin plugin (roles, user management) | core | src/infra/auth/index.ts | test/auth-matrix.test.ts | docs/guides/auth.md | ADMIN_ENABLED=false |
| Core | API keys (@better-auth/api-key) | core | src/infra/auth/index.ts, src/http/plugins/auth-guard.ts | test/api-keys.test.ts | docs/guides/auth.md | API_KEYS_ENABLED=false |
| Example | GitHub OAuth | example (off) | src/infra/auth/index.ts | test/oauth.test.ts | docs/guides/auth.md | leave GITHUB_* unset |
| Docs-only | Other Better Auth plugins (bearer, 2FA, passkey, organization, magic link) | docs | docs/recipes/new-auth-plugin.md | — | docs/recipes/new-auth-plugin.md | follow the recipe |
| Core | Email (SMTP via Nodemailer, console fallback) | core | src/infra/mail.ts | test/mail.test.ts | docs/guides/email.md | unset SMTP_HOST |
| Core | Mail templates (pure functions) | core | src/mail | test/mail.test.ts | docs/guides/email.md | — |
| Core | Email verification and password reset | core | src/infra/auth/index.ts, src/mail | test/auth-emails.test.ts | docs/guides/email.md | AUTH_REQUIRE_EMAIL_VERIFICATION=false |
| Docs-only | Resend / provider SDKs | docs | docs/recipes/swap-email-provider.md | — | docs/recipes/swap-email-provider.md | follow the recipe |
| Docs-only | React Email templates | docs | docs/guides/email.md | — | docs/guides/email.md | — |
| Docs-only | Bounce/complaint webhooks | docs | docs/reference/email-deliverability.md | — | docs/reference/email-deliverability.md | — |
| Core | File storage (Bun.file / Bun S3Client) | core | src/infra/storage.ts | test/storage.test.ts | docs/guides/storage.md | unset S3_BUCKET for local |
| Example | CRUD, ownership, pagination (posts/categories) | example | src/modules/posts, src/modules/categories | test/posts.test.ts, test/categories.test.ts | docs/examples/posts-categories.md | remove the example |
| Core | Routing, groups, params, query | core | src/modules/* | test/posts.test.ts | docs/recipes/new-module.md | — |
| Example | File upload + download (t.File, fileType) | example | src/modules/files | test/files.test.ts | docs/examples/files.md | remove the example |
| Example | Admin overview and user listing | example | src/modules/admin | test/admin.test.ts | docs/examples/admin.md | remove the example |
| Example | Background jobs (pg-boss) | example | src/jobs, src/infra/boss.ts, src/worker.ts | test/jobs.test.ts | docs/guides/background-jobs.md | remove the example |
| Example | Scheduled jobs (pg-boss schedule) | example (off) | src/jobs/posts-digest.ts | test/jobs.test.ts | docs/guides/scheduling.md | POSTS_DIGEST_ENABLED=false |
| Docs-only | @elysia/cron | docs | docs/guides/scheduling.md | — | docs/guides/scheduling.md | add the plugin in src/index.ts |
| Docs-only | Serverless background work (waitUntil, push queues) | docs | docs/guides/background-jobs.md | — | docs/guides/background-jobs.md | — |
| Example | Notifications (database + email) | example | src/modules/notifications | test/notifications.test.ts | docs/examples/notifications.md | remove the example |
| Example | Audit log | example | src/modules/audit | test/audit.test.ts | docs/examples/audit-log.md | remove the example |
| Example | WebSocket (Elysia .ws) | example | src/modules/realtime | test/realtime.test.ts | docs/examples/realtime.md | remove the example |
| Docs-only | Server-Sent Events / streaming | docs | docs/examples/realtime.md | — | docs/examples/realtime.md | — |
| Example | Cache (Bun.redis cache-aside) | example | src/infra/redis.ts, src/modules/posts/service.ts | test/cache.test.ts | docs/examples/cache.md | unset REDIS_URL |
| Core | Deployment: Docker / VPS | core | Dockerfile, compose.prod.yml | ci docker job | docs/deployment/docker-compose-vps.md | — |
| Example | Deployment: Vercel | example | vercel.json, server.ts | manual (not CI-verified); maintainer vercel-build when VERCEL_TOKEN is set | docs/deployment/vercel.md | delete vercel.json, server.ts and the vercel-build script |
| Docs-only | Deployment: container platforms, systemd | docs | docs/deployment | — | docs/deployment | — |
| Excluded | Cloudflare Workers / edge runtimes | excluded | docs/deployment/overview.md | — | docs/deployment/overview.md | Bun APIs unavailable |
| Excluded | Node.js adapter | excluded | docs/deployment/overview.md | — | docs/deployment/overview.md | Bun APIs used throughout |
