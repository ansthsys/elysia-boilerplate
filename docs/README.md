# Documentation

One page per topic: which options exist, which one to pick, what to change and how to verify it. Pages marked `(planned)` are tracked in the roadmap issue and get a link when they land.

## Getting started

- [Installation](getting-started/installation.md): prerequisites, creating a project, first run
- [Configuration](getting-started/configuration.md): how `.env` and `.env.test` are loaded
- [Project structure](getting-started/project-structure.md): folder roles and where to add code

## Guides

- [Auth](guides/auth.md): sessions, roles, permissions, API keys and GitHub OAuth
- [Database](guides/database.md): Drizzle on Bun SQL, migrations, seeding
- [Email](guides/email.md): console and SMTP transports, templates
- [Storage](guides/storage.md): local disk and S3-compatible storage
- [Background jobs](guides/background-jobs.md): pg-boss workers, serverless options
- [Scheduling](guides/scheduling.md): recurring jobs
- [Logging](guides/logging.md): structured logs and request ids
- [Validation and errors](guides/validation-and-errors.md): error model and response envelope
- [Security](guides/security.md): headers, CORS and rate limiting
- [OpenAPI](guides/openapi.md): generated API documentation
- [Testing](guides/testing.md): test database, helpers and factories
- [Client typing](guides/client-typing.md): typed client exports for consumers

## Examples

- [Posts and categories](examples/posts-categories.md): CRUD module reference
- [Files](examples/files.md): upload and download
- [Admin](examples/admin.md): overview and user listing
- [Background jobs](examples/background-jobs.md): queued email, welcome email, weekday digest
- [Notifications](examples/notifications.md): in-app and email
- [Audit log](examples/audit-log.md): who changed what
- [Realtime](examples/realtime.md): authenticated WebSocket
- [Cache](examples/cache.md): Redis cache-aside

## Recipes

- [New module](recipes/new-module.md): add a module with model, repository, service and controller
- [New table](recipes/new-table.md): add a Drizzle table, migration and factory
- [New auth plugin](recipes/new-auth-plugin.md): enable another Better Auth plugin
- [New job](recipes/new-job.md): add a pg-boss job and its worker
- [Swap email provider](recipes/swap-email-provider.md): use a provider SDK instead of SMTP
- [Switch database](recipes/switch-database.md): use another database with Drizzle
- [Remove an example](recipes/remove-an-example.md): delete an example module cleanly
- [Add an Elysia plugin](recipes/add-elysia-plugin.md): register an official plugin, and the Elysia features not wired in

## Deployment

- [Overview](deployment/overview.md): comparison of the deployment options and the production checklist
- [Docker Compose on a VPS](deployment/docker-compose-vps.md): production compose, TLS with Caddy, updates
- [Container platforms](deployment/container-platforms.md): Railway, Fly.io, Render and Koyeb
- [Vercel](deployment/vercel.md): the API as a Bun function, and what does not work there
- [Bun with systemd](deployment/bun-systemd.md): a bare VM with a systemd unit
- [Database backups](deployment/database-backups.md): dump, restore and a nightly job

## Upgrading

- [Upgrading](upgrading/README.md): versioning and the manual template update
- [Elysia 2](upgrading/elysia-v2.md): moving this project from Elysia 1.4 to 2 with the official codemod

## Reference

- [Environment variables](reference/env-vars.md): every variable, its default and validation rule
- [Scripts](reference/scripts.md): every `package.json` script
- [Choices](reference/choices.md): the opinions this project takes and how to opt out
- [Feature coverage](reference/feature-coverage.md): status of every feature
- [Email deliverability](reference/email-deliverability.md): SPF, DKIM, DMARC and sending reputation
