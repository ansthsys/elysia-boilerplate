# elysia-boilerplate

[![ci](https://github.com/ansthsys/elysia-boilerplate/actions/workflows/ci.yml/badge.svg)](https://github.com/ansthsys/elysia-boilerplate/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![elysia](https://img.shields.io/badge/elysia-1.4-blueviolet.svg)](https://elysiajs.com)
[![bun](https://img.shields.io/badge/bun-%E2%89%A51.3-black.svg)](https://bun.com)

Production-ready Elysia v1 + Bun REST API boilerplate: official libraries used directly, a manual in `docs/`, and variations documented as copy-paste recipes. It is under active construction; progress is tracked in the [roadmap issue](https://github.com/ansthsys/elysia-boilerplate/issues/53).

## Contents

- [Features](#features)
- [Quick start](#quick-start)
- [Start your project](#start-your-project)
- [Choose your setup](#choose-your-setup)
- [Project structure](#project-structure)
- [Scripts](#scripts)
- [Documentation](#documentation)
- [Upgrading](#upgrading)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Core** Bun, strict TypeScript and Biome, with `#` import aliases.
- **Core** CI pipeline: lint, typecheck, test (PostgreSQL service), build and a Docker image build.
- **Core** Docker Compose for development: PostgreSQL, Mailpit and an optional S3-compatible service, all on named volumes.
- **Core** Agent entry files and the official Elysia skills.
- **Core** Better Auth: email/password with cookie sessions, `auth` / `role` / `permission` route guards and a role/permission table. Admin user management on by default; API keys and GitHub OAuth opt in by environment.
- **Core** Email over SMTP (any provider) with a console fallback, Mailpit in development, pure templates, verification and password-reset emails, and production sender guardrails.
- **Core** File storage on the local disk or any S3-compatible service (AWS S3, R2, Spaces, B2, Supabase) with Bun's built-in APIs, plus presigned URLs.
- **Core** HTTP contract: validated env, `{ data }` / `{ error }` envelopes with per-status OpenAPI models ([errors](docs/guides/validation-and-errors.md)), JSON request logs with request ids ([logging](docs/guides/logging.md)), security headers, CORS and rate limiting ([security](docs/guides/security.md)), OpenAPI with Scalar ([OpenAPI](docs/guides/openapi.md)), health check, graceful shutdown and a typed Eden client ([client typing](docs/guides/client-typing.md)).
- **Core** Database: Drizzle on Bun SQL with generated migrations run as a release step, seeders and factories ([database](docs/guides/database.md)), and a disposable test database per run ([testing](docs/guides/testing.md)).
- **Core** Deployment guides (Docker Compose on a VPS, container platforms, Vercel, Bun with systemd) with a production compose file ([deployment](docs/deployment/overview.md)), and upgrade guides for new boilerplate versions and Elysia 2 ([upgrading](docs/upgrading/README.md)).
- **Example** Modules: [posts and categories](docs/examples/posts-categories.md) (CRUD, ownership, permissions, pagination, review workflow), [files](docs/examples/files.md), [admin](docs/examples/admin.md), [notifications](docs/examples/notifications.md), [audit log](docs/examples/audit-log.md) and an authenticated [WebSocket](docs/examples/realtime.md).
- **Example** Infrastructure: [background jobs](docs/examples/background-jobs.md) on pg-boss (queued email, welcome email, weekday digest) and a Redis [cache](docs/examples/cache.md), off unless `REDIS_URL` is set.

Examples are working, tested modules; remove any of them with the [removal recipe](docs/recipes/remove-an-example.md).

## Quick start

```bash
gh repo create my-app --template ansthsys/elysia-boilerplate --private --clone
cd my-app
bun install
bun run init
docker compose up -d
bun run db:migrate
bun dev
```

Prefer the browser? Use the **Use this template** button on GitHub, then clone your new repository. If you use `git clone` instead, run `rm -rf .git && git init` first.

## Start your project

`bun run init` prepares a template copy:

- removes the maintainer files (contribution guides, issue and PR templates, maintainer workflow, upgrade rules and rehearsal, codemod, consumer typing and core-only checks);
- removes the Contributing section of this README, which links to a deleted file;
- sets the package name, resets the version to `0.1.0` and drops the `repository` field and the `init` script;
- creates `.env` and `.env.test` from the examples when they do not exist;
- deletes itself.

Manual equivalent:

```bash
rm -rf CONTRIBUTING.md CHANGELOG.md SECURITY.md CODE_OF_CONDUCT.md SUPPORT.md .github/ISSUE_TEMPLATE .github/pull_request_template.md .github/workflows/maintainer.yml upgrades scripts/codemod-check.ts scripts/check-consumers.ts scripts/remove-examples.sh scripts/upgrade-rehearsal.sh docs/upgrading/_template.md test/consumers scripts/init.ts
cp .env.example .env
cp .env.test.example .env.test
```

Then delete the `## Contributing` section and its contents entry from `README.md`, edit `name` in `package.json`, delete the `init` script entry, and keep `boilerplate.version`.

## Choose your setup

### Email

| Option                   | Use when                                             | You change                                |
| ------------------------ | ---------------------------------------------------- | ----------------------------------------- |
| Console (no `SMTP_HOST`) | tests, or a quick start without Docker               | nothing                                   |
| Mailpit                  | local development with a real inbox                  | nothing (`.env.example` points to it)     |
| SMTP provider            | production                                           | `SMTP_*` and `MAIL_FROM`                  |
| Provider SDK             | batch API or provider-only features                  | `src/infra/mail.ts`                       |
| Queued sending           | high volume or slow providers; non-blocking requests | enqueue a job instead of `await sendMail` |

Details: [Email guide](docs/guides/email.md).

### Storage

| Option                 | Use when                                                 | You change     |
| ---------------------- | -------------------------------------------------------- | -------------- |
| Local folder (default) | development and a single server with a persistent volume | `STORAGE_PATH` |
| S3-compatible          | serverless, several servers, CDN, large files            | `S3_*`         |

Details: [Storage guide](docs/guides/storage.md).

### Background jobs

| Option                   | Use when                                             | You change                                 |
| ------------------------ | ---------------------------------------------------- | ------------------------------------------ |
| Inline `await` (default) | the work is fast and the user waits for it anyway    | nothing                                    |
| pg-boss in-process       | one container; small or free-tier hosting            | `JOBS_IN_PROCESS=true` (default)           |
| pg-boss separate worker  | jobs must scale or must not slow the API             | `JOBS_IN_PROCESS=false` + `bun run worker` |
| Serverless               | the API runs on Vercel, Netlify, Lambda or Cloud Run | see the guide                              |

Details: [Background jobs guide](docs/guides/background-jobs.md).

### Auth

| Option             | Use when                                               | You change                                  |
| ------------------ | ------------------------------------------------------ | ------------------------------------------- |
| Sessions (default) | a web frontend signs users in                          | nothing                                     |
| Admin & roles      | some actions need an admin; admin user management      | `ADMIN_ENABLED` (on by default)             |
| API keys           | scripts, CI, server-to-server or customer integrations | `API_KEYS_ENABLED=true`                     |
| GitHub OAuth       | users sign in with GitHub                              | `GITHUB_CLIENT_ID` + `GITHUB_CLIENT_SECRET` |
| No auth            | the API is entirely public                             | `AUTH_ENABLED=false`                        |

Details: [Auth guide](docs/guides/auth.md).

### Deployment

| Option                  | Use when                                            | You change                                  |
| ----------------------- | --------------------------------------------------- | ------------------------------------------- |
| Docker Compose on a VPS | one server you control (default)                    | `.env.production`, a domain, a TLS proxy    |
| Container platform      | managed containers (Railway, Fly.io, Render, Koyeb) | platform env, release command, health check |
| Vercel                  | the API is request/response only                    | `vercel.json`, project env, pooled database |
| Bun with systemd        | a bare VM without Docker                            | a systemd unit, an env file, a proxy        |

Details: [Deployment overview](docs/deployment/overview.md).

## Project structure

| Path              | Role                                                                       |
| ----------------- | -------------------------------------------------------------------------- |
| `src/app.ts`      | Composition root: the Elysia app that the server and tests import          |
| `test/`           | Tests, run with `bun test`                                                 |
| `docs/`           | The manual, starting at [docs/README.md](docs/README.md)                   |
| `docker/`         | Files mounted into the development compose services                        |
| `scripts/`        | Project scripts                                                            |
| `.agents/skills/` | Skills for AI agents; `.claude/skills` and `.commandcode/skills` link here |

The full layout is in [project structure](docs/getting-started/project-structure.md).

## Scripts

| Command               | Description                                                |
| --------------------- | ---------------------------------------------------------- |
| `bun dev`             | Start the server and restart on file changes               |
| `bun run build`       | Bundle the app into `dist/`                                |
| `bun run start`       | Start the built server from `dist/`                        |
| `bun run typecheck`   | Type-check with `tsc --noEmit`                             |
| `bun run lint`        | Lint and check formatting with Biome                       |
| `bun run format`      | Apply Biome fixes and formatting                           |
| `bun test`            | Run the test suite                                         |
| `bun run db:generate` | Generate a migration from schema changes                   |
| `bun run db:migrate`  | Apply pending migrations                                   |
| `bun run db:seed`     | Seed the database                                          |
| `bun run docs:links`  | Check the relative links in the docs                       |
| `bun run init`        | Turn a template copy into a clean project (removes itself) |

Every script, including the auth, OpenAPI, mail and worker scripts: [scripts reference](docs/reference/scripts.md).

## Documentation

Start at [docs/README.md](docs/README.md). It groups every page under Getting started, Guides, Examples, Recipes, Deployment, Upgrading and Reference.

| Page                                                           | Summary                                      |
| -------------------------------------------------------------- | -------------------------------------------- |
| [Installation](docs/getting-started/installation.md)           | Prerequisites, creating a project, first run |
| [Configuration](docs/getting-started/configuration.md)         | How `.env` and `.env.test` are loaded        |
| [Project structure](docs/getting-started/project-structure.md) | Folder roles and where to add code           |
| [Feature coverage](docs/reference/feature-coverage.md)         | Status of every feature                      |
| [Choices](docs/reference/choices.md)                           | Why each opinion, and how to opt out         |
| [Deployment](docs/deployment/overview.md)                      | Options and the production checklist         |

## Upgrading

| Upgrade                   | Guide                                                       |
| ------------------------- | ----------------------------------------------------------- |
| Newer boilerplate version | [Template update](docs/upgrading/README.md#template-update) |
| Elysia 1.4 → 2            | [Upgrade to Elysia 2](docs/upgrading/elysia-v2.md)          |

Your base version is `boilerplate.version` in `package.json`; per-release steps live in `docs/upgrading/<version>.md`.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first: branches, Conventional Commits and the official-commands-first rule are described there.

## License

[MIT](LICENSE)
