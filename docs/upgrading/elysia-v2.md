# Upgrade to Elysia 2

This project runs on Elysia 1.4 and is written so the official `@elysia/codemod` does most of the move to Elysia 2. This page is the ordered checklist for this codebase: what the codemod changes, what it leaves, and what to retest. Elysia 2 is a release candidate; the versions below are the ones the maintainer rehearsal last ran against.

| Step | What                                  | Effort                            |
| ---- | ------------------------------------- | --------------------------------- |
| 1–3  | prerequisites, dry run, apply codemod | automatic                         |
| 4    | dependency changes                    | one command block                 |
| 5    | TypeBox adapter                       | one file, or a fallback per table |
| 6    | manual items the codemod leaves       | about ten files                   |
| 7–8  | retest behavior changes, run checks   | the test suite                    |

## 1. Prerequisites

- A clean git tree, so every codemod change shows up in `git diff`.
- `bun run lint && bun run typecheck && bun test` pass on Elysia 1.4.

## 2. Dry run

```bash
bunx @elysia/codemod@2.0.0-rc.0 --check
```

Expected for this codebase:

| Finding                                                   | Count | Kind            |
| --------------------------------------------------------- | ----- | --------------- |
| `verb(path, handler, hook)` → `verb(path, hook, handler)` | 35    | automatic       |
| `NotFoundError` → `NotFound`                              | 19    | automatic       |
| `{ as: 'global' }` → `'global'`                           | 2     | automatic       |
| macro `resolve` → `derive`                                | 1     | automatic       |
| `.ws()` needs `.use(websocket())`                         | 1     | automatic       |
| `warning[elysia-warn-websocket]`                          | 1     | manual (step 6) |
| `warning[elysia-warn-file-type]`                          | 1     | manual (step 6) |

## 3. Apply

```bash
bunx @elysia/codemod@2.0.0-rc.0 --yes
bun run format
```

The codemod sets `"elysia": "rc"` in `package.json`; step 4 replaces it with an exact version.

## 4. Dependencies

```bash
bun pm pkg delete overrides
bun remove @sinclair/typebox
bun add --exact elysia@2.0.0-rc.10 @elysia/cors@2.0.0-rc.1 @elysia/openapi@2.0.0-rc.2 elysia-rate-limit@5.1.2 typebox@1.4.10
bun add -d --exact @elysia/eden@2.0.0-rc.2
```

| Package             | 1.4 line               | 2.x line                              |
| ------------------- | ---------------------- | ------------------------------------- |
| `elysia`            | `1.4.x`                | `2.x` (needs `typebox` ≥ 1.3)         |
| `@elysia/*` plugins | `1.4.x`                | `2.x`                                 |
| `@sinclair/typebox` | `0.34.x` + `overrides` | removed; `typebox` `1.x`              |
| `elysia-rate-limit` | `4.6.x`                | `5.x`                                 |
| `drizzle-typebox`   | `0.3.x`                | no `typebox` 1.x release yet (step 5) |

## 5. TypeBox adapter

`src/infra/db/typebox.ts` is the only file that imports TypeBox directly. Elysia 2's `t` is built on `typebox` 1.x, while `drizzle-typebox` 0.3 still types its output with `@sinclair/typebox` 0.34. The rehearsal shows the result: most typecheck errors are `'query' is of type 'unknown'` and `TObject<{}> is missing ... [Kind]` in `model.ts`, `repository.ts` and `service.ts` of modules with table-derived schemas.

Before:

```ts
import { createSchemaFactory } from 'drizzle-typebox'
import { t } from 'elysia'

export const { createInsertSchema, createSelectSchema, createUpdateSchema } = createSchemaFactory({
	typeboxInstance: t,
})

export type { Static, TSchema } from '@sinclair/typebox'
```

After, once `drizzle-typebox` publishes a `typebox` 1.x release: the same file with `export type { Static, TSchema } from 'typebox'`. Until then, pick a fallback per table:

| Fallback                            | Change                                                                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Hand-written schemas                | replace `createSelectSchema(posts)` with a `t.Object({...})` that lists the columns                                      |
| Standard Schema through drizzle-zod | `bun add --exact drizzle-zod zod`, then `createSelectSchema(posts)` from `drizzle-zod`; Elysia 2 accepts Standard Schema |

## 6. Manual items

Every item below comes from the rehearsal on this codebase.

| Where                                  | Change                                                                                                                                                            |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/http/errors.ts` and its users     | the codemod renames this project's own `NotFoundError` to `NotFound` too. Keep it or rename it back, consistently                                                 |
| `src/http/plugins/error-handler.ts`    | `InvalidFileType` is no longer exported: delete that branch. Validation details lose `summary`; read `message`                                                    |
| `src/index.ts` and `src/modules/files` | call `setFileTypeDetector(...)` once at the entry with `file-type`; `fileType()` now returns a boolean, so throw `UnsupportedMediaTypeError` yourself to keep 415 |
| `src/http/schemas/envelope.ts`         | `TSchema` is no longer exported by `elysia`; import it from `#infra/db/typebox`                                                                                   |
| `src/http/plugins/auth-guard.ts`       | macro `derive` callbacks need typed parameters; check that `user` reaches route handlers again                                                                    |
| `model.ts` files                       | `t.Composite([A, B])` becomes `t.Composite(A, B)` (typebox 1.x takes two arguments)                                                                               |
| `src/modules/realtime/index.ts`        | `ws.data.*` is inlined onto `ws`; `server` can be `undefined`                                                                                                     |
| `docs/snippets/security-1.ts`          | the scope `'scoped'` is now `'plugin'`                                                                                                                            |

## 7. Behavior changes to retest

| Change in Elysia 2                                                                | Retest here                                       |
| --------------------------------------------------------------------------------- | ------------------------------------------------- |
| a route schema overrides a guard schema; `schema: 'merge'` keeps both             | routes inside `.guard()` blocks                   |
| a non-`undefined` `afterHandle` value replaces the response and skips later hooks | `test/request-logger.test.ts`                     |
| the macro `resolve` is now `derive`, run after validation                         | `test/guards.test.ts`, `test/auth-matrix.test.ts` |
| `abortSignal` is on by default; cancelled requests stop between lifecycle stages  | long uploads in `test/files.test.ts`              |
| `t.UnionEnum` no longer defaults to its first value                               | query enums such as post `status`                 |
| production redaction of error messages depends on the error type                  | `test/error-handler.test.ts` in production mode   |

## 8. Verify

```bash
bun run lint && bun run typecheck && bun test && bun run build
```

Then run the app (`bun dev`) and open `/docs` to compare the OpenAPI output with the 1.4 version.

## 9. Update the agent skill

Change the version note in `.agents/skills/elysia-boilerplate/SKILL.md` to Elysia 2, and point agents at the `elysiajs` skill instead of `elysiajs-v1` in `AGENTS.md`.

## References

- [Elysia 2.0 announcement](https://elysiajs.com/blog/elysia-20)
- [`@elysia/codemod` on npm](https://www.npmjs.com/package/@elysia/codemod)
- [Upgrading this boilerplate](README.md)
