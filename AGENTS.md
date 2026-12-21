# Agent guide

Elysia **1.4** REST API on Bun, created from elysia-boilerplate. The documentation in `docs/` is the source of truth for humans and agents alike; this file only points to it.

## Read first

- `docs/README.md`: index of every guide, recipe and reference page.
- `docs/reference/choices.md`: the opinions this project takes and how to opt out.
- Skills: `elysia-boilerplate` (this project's conventions), `elysiajs-v1` (Elysia 1.4 API). The `elysiajs` skill describes Elysia 2; use it only when following `docs/upgrading/elysia-v2.md`.

## Commands

| Task    | Command                                         |
| ------- | ----------------------------------------------- |
| Develop | `bun dev`                                       |
| Check   | `bun run lint && bun run typecheck && bun test` |
| Build   | `bun run build`                                 |

Full list: `docs/reference/scripts.md`.

## Non-negotiables

- Follow the recipe in `docs/recipes/` for the task at hand (new module, table, job, auth plugin, ...).
- Use official library APIs directly; do not add wrappers, registries or driver layers.
- Import types a library already exports (for example pino's `LevelWithSilent`, Elysia's `FileUnit`); never re-declare them.
- Official commands first: create, install and generate with each tool's documented command (for example `bun add --exact`, `bun pm pkg set`, `bun run db:generate`, `bun run auth:generate`, a UI library's own CLI such as `shadcn add` in a frontend). Commit the raw output, then adjust. Never hand-write files, dependency entries, migrations or components that a command can generate.
- `process.env` is read only in `src/config/env.ts`.
- Comments explain why, never what.
- Write code, comments and docs in English.
