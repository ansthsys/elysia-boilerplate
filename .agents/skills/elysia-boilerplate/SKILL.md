---
name: elysia-boilerplate
description: Conventions of the elysia-boilerplate project (Elysia 1.4, Better Auth, Drizzle on Bun SQL, pg-boss). Use when adding or changing modules, tables, permissions, auth plugins, email, jobs, storage, tests or docs in a project created from this boilerplate.
---

# elysia-boilerplate

The documentation in `docs/` is the source of truth; this skill only points to it. Read the linked page before you change code, and follow it literally.

## Version

- Elysia **1.4**. Use the `elysiajs-v1` skill for framework APIs.
- Elysia 2.x: only when following [Upgrade to Elysia 2](../../../docs/upgrading/elysia-v2.md), then use the `elysiajs` skill.

## When to use

Any change inside a project created from this boilerplate: new endpoints, tables, permissions, auth plugins, emails, jobs, storage, tests, deployment or docs.

## Task → recipe

| Task                                   | Read first                                                                 |
| -------------------------------------- | -------------------------------------------------------------------------- |
| Add an endpoint group                  | [New module](../../../docs/recipes/new-module.md), then [references/new-module.md](references/new-module.md) |
| Add or change a table                  | [New table](../../../docs/recipes/new-table.md)                            |
| Add a permission or a guarded route    | [Auth](../../../docs/guides/auth.md), [references/auth.md](references/auth.md) |
| Enable a Better Auth plugin            | [New auth plugin](../../../docs/recipes/new-auth-plugin.md)                |
| Add an Elysia plugin                   | [Add an Elysia plugin](../../../docs/recipes/add-elysia-plugin.md)         |
| Send an email or add a template        | [Email](../../../docs/guides/email.md), [references/jobs-and-mail.md](references/jobs-and-mail.md) |
| Add a background job or schedule       | [New job](../../../docs/recipes/new-job.md), [references/jobs-and-mail.md](references/jobs-and-mail.md) |
| Store or serve files                   | [Storage](../../../docs/guides/storage.md)                                 |
| Change errors or the response shape    | [Validation and errors](../../../docs/guides/validation-and-errors.md)     |
| Write tests                            | [Testing](../../../docs/guides/testing.md)                                 |
| Add an environment variable            | [Environment variables](../../../docs/reference/env-vars.md)               |
| Remove an example module               | [Remove an example](../../../docs/recipes/remove-an-example.md)            |
| Swap the email provider or database    | [Swap email provider](../../../docs/recipes/swap-email-provider.md), [Switch database](../../../docs/recipes/switch-database.md) |
| Deploy                                 | [Deployment overview](../../../docs/deployment/overview.md)                |
| Find which page answers a question     | [references/docs-map.md](references/docs-map.md)                           |

## Non-negotiables

1. **Official commands first.** Scaffold, install and generate with each tool's documented command (`bun add --exact`, `bun pm pkg set`, `bun run db:generate`, `bun run auth:generate`); commit the raw output, then adjust. Never hand-write dependency entries, migrations or auth tables.
2. **Import types a library already exports** (pino's `LevelWithSilent`, Elysia's `FileUnit`, Better Auth's `User`); never re-declare them.
3. **No wrappers.** `src/infra` exports configured clients of official libraries; no custom interfaces, registries or driver layers. Variations go into docs as recipes.
4. **Imports.** Other `src` files through `#` aliases (`#http/errors`, `#infra/db/client`); relative only inside one module folder. Folder indexes explicitly: `#infra/auth/index`. `t` only from `elysia`; TypeBox only in `src/infra/db/typebox.ts`.
5. **Layers.** Services never import `elysia`, `#infra/db/client` or another module's repository. Repositories never import `#http/*` or throw `AppError`. 404 before 403.
6. **Codemod-safe routes.** Inline handler, object-literal hook as the third argument, `response` with `errorResponses(...)` and `detail.summary` on every route, `status(201, ...)` for non-200 success, no comments between route arguments, `instanceof` in `onError`, no `.code` read inside `onError`.
7. **Env.** `process.env` is read only in `src/config/env.ts`. A new variable goes into `env.ts`, `.env.example`, `.env.test.example` and `docs/reference/env-vars.md` with the same default.
8. **Comments explain why**, never what. No banners, no commented-out code, no `TODO` without an issue link.
9. **No import-time side effects**: importing a module opens no connection, starts no timer and listens on nothing.
10. **English** for code, comments, docs, commits and test names.

## Before you finish

- [ ] `bun run lint && bun run typecheck && bun test && bun run build` pass.
- [ ] The docs page for the area is updated, and snippets over 10 lines live in `docs/snippets/`.
- [ ] A row in [feature coverage](../../../docs/reference/feature-coverage.md) only for a new boilerplate capability, not for a product module.
- [ ] New scripts are listed in [scripts](../../../docs/reference/scripts.md); new variables in the env reference (`test/docs.test.ts` checks both).
- [ ] In the boilerplate repository itself: a `CHANGELOG.md` line under `[Unreleased]`.
