# Changelog

All notable changes to this boilerplate are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Each release lists the files that changed and links to an upgrade page in `docs/upgrading/` when existing projects need to act.

## [Unreleased]

## [1.0.1] - 2026-12-22

Patch release. One file changes; see [Upgrade to 1.0.1](docs/upgrading/1.0.1.md).

### Fixed

- Dependabot now uses the `bun` ecosystem, so dependency updates work with `bun.lock` (#134).

## [1.0.0] - 2026-12-21

First stable release. Nothing to migrate; see [Upgrade to 1.0.0](docs/upgrading/1.0.0.md).

### Added

- Project tooling: Bun, TypeScript, Biome, package imports/exports.
- Agent entry files and Elysia skills for AI-assisted development.
- CI pipeline: lint, typecheck, test (PostgreSQL service) and build.
- Maintainer CI check that keeps the code compatible with the official Elysia 2 codemod.
- Dockerfile and development compose (PostgreSQL, Mailpit, optional S3) with persistent named volumes.
- README, documentation index, getting-started guides and the `bun run init` project initializer.
- Validated environment configuration with a single startup error listing every problem.
- Response envelope, typed error classes, per-status OpenAPI error models and a global error handler.
- Structured JSON request logging with request ids, redaction and correlated error logs.
- Security headers, CORS allow-list with credentials, and per-IP rate limiting with trusted-proxy support.
- OpenAPI document and Scalar UI at /docs, with an export script for type generation.
- Health endpoint, server entry with graceful shutdown, and container health check.
- Typed client exports for Eden and OpenAPI consumers, verified against four project setups.
- PostgreSQL via Drizzle on Bun SQL, migrations as a release step, seeding CLI and a disposable test database.
- Table-derived validation schemas through a single TypeBox adapter, plus factory and seeder conventions.
- Database guide, switch-database recipe and backup/persistence guide.
- Better Auth email/password authentication with cookie sessions, mounted at /api/auth and switchable with AUTH_ENABLED.
- Route guards (auth, role, permission), role/permission table and can() helper for services.
- Admin plugin with roles and user management, switchable with ADMIN_ENABLED without migrations.
- API key authentication for auth-protected routes, switchable with API_KEYS_ENABLED.
- GitHub OAuth sign-in, enabled when GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET are set.
- Auth guide (switches, roles, API keys, OAuth) and recipe for adding Better Auth plugins.
- Email sending over SMTP with a console fallback, Mailpit for development, template helpers and production sender guardrails.
- Verification and password-reset emails with templates and a production guardrail.
- Email guide, provider settings, deliverability checklist and provider SDK recipe.
- File storage on the local disk or any S3-compatible service using Bun's built-in APIs.
- Posts and categories example with ownership, permissions, pagination, filters and a review workflow; new-module and remove-an-example recipes.
- File upload example with content-type detection, ownership and local/S3 downloads.
- Admin example with an overview and enriched user listing on top of Better Auth's admin endpoints.
- Background jobs and schedules with pg-boss (queued email, welcome email, weekday digest), in-process or as a separate worker.
- Notifications example with unread state and queued email, triggered when a post is published.
- Audit log example recording post and category changes, queryable by admins.
- Authenticated WebSocket example that pushes notifications to connected users.
- Redis cache-aside example for the posts list using Bun's built-in Redis client.
- Complete example removal recipe, verified by a core-only CI build.
- Pre-commit hook (husky + lint-staged) that runs Biome on staged files.
- Deployment guides for Docker Compose on a VPS, container platforms, Vercel and Bun with systemd, plus a production compose file.
- Complete feature coverage matrix, documented choices with opt-outs, and consistency tests for env and scripts documentation.
- Upgrade guides for Elysia 2 (official codemod) and for newer boilerplate versions, with a CI rehearsal.
- elysia-boilerplate agent skill that indexes the documentation and recipes.

### Changed

- Dependencies updated within Elysia 1.4: Elysia 1.4.34, Better Auth 1.7.31, Nodemailer 10.6.10, pg-boss 12.43.0 and TypeScript 7.1.2.
- Final documentation review with automated local link checking.

### Fixed

- Uploads rejected by a file content check answer 415 instead of 500; `file-type` is now a pinned dependency.
- Rate-limited requests are logged with status 429 and their error body includes the request id.
- `bun run init` also removes the maintainer-only consumer typing check.
- Typed clients may omit `page` and `perPage` on paginated routes; `pageWindow()` resolves the defaults on the server.
- `bun run init` removes the README Contributing section, so a new project's `bun run docs:links` and CI lint pass.
- The `send-mail` worker drains a burst of queued emails in seconds instead of one email per polling cycle.
