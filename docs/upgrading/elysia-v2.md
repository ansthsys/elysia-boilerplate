# Upgrade to Elysia 2

This project runs on Elysia 1.4 and is written so the official `@elysia/codemod` does most of the move to Elysia 2. This page is the ordered checklist for this codebase: what the codemod changes, what it leaves, and what to retest. Elysia 2 is a release candidate. Steps 4–6 were applied on a copy of this codebase with the versions below: `bun run typecheck` reported no errors and `bun test` passed (131 pass, 4 environment skips). The maintainer rehearsal re-runs steps 1–4 on every change and reports drift.

| Step | What                                  | Effort                     |
| ---- | ------------------------------------- | -------------------------- |
| 1–3  | prerequisites, dry run, apply codemod | automatic                  |
| 4    | dependency changes                    | one command block          |
| 5    | table-derived schemas                 | about six `model.ts` files |
| 6    | manual items the codemod leaves       | about fifteen files        |
| 7–8  | retest behavior changes, run checks   | the test suite             |

## 1. Prerequisites

- A clean git tree, so every codemod change shows up in `git diff`.
- `bun run lint && bun run typecheck && bun test` pass on Elysia 1.4.

## 2. Dry run

```bash
bunx @elysia/codemod@2.0.0-rc.0 --check
```

Expected for this codebase:

| Finding                                                   | Count | Kind                                 |
| --------------------------------------------------------- | ----- | ------------------------------------ |
| `verb(path, handler, hook)` → `verb(path, hook, handler)` | 35    | automatic                            |
| `NotFoundError` → `NotFound`                              | 19    | automatic                            |
| `{ as: 'global' }` → `'global'`                           | 2     | automatic; one more by hand (step 6) |
| macro `resolve` → `derive`                                | 1     | automatic; two more by hand (step 6) |
| `.ws()` needs `.use(websocket())`                         | 1     | automatic                            |
| `warning[elysia-warn-websocket]`                          | 1     | manual (step 6)                      |
| `warning[elysia-warn-file-type]`                          | 1     | manual (step 6)                      |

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

| Package             | 1.4 line               | 2.x line                      |
| ------------------- | ---------------------- | ----------------------------- |
| `elysia`            | `1.4.x`                | `2.x` (needs `typebox` ≥ 1.3) |
| `@elysia/*` plugins | `1.4.x`                | `2.x`                         |
| `@sinclair/typebox` | `0.34.x` + `overrides` | removed; `typebox` `1.x`      |
| `elysia-rate-limit` | `4.6.x`                | `5.x`                         |
| `drizzle-typebox`   | `0.3.x`                | removed (step 5)              |

## 5. TypeBox adapter

`drizzle-typebox` has no release for `typebox` 1.x (0.3.3 and its `1.0.0-beta` both peer on `@sinclair/typebox` 0.34). On Elysia 2 it breaks at runtime, not only in types: it builds objects with TypeBox 0.34, so `t.Pick` and `t.Omit` over a table-derived schema return an empty object. Table-derived schemas therefore cannot survive the upgrade as they are.

| Option                        | Change                                                                                                      | Status                                                                              |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Hand-written schemas (proven) | `bun remove drizzle-typebox`; one `t.Object` per row and body in each `model.ts`; types from `UnwrapSchema` | typecheck and all tests pass on the rc versions above                               |
| `drizzle-orm/typebox`         | the same factory from `drizzle-orm` 1.0, which peers on `typebox` 1.x                                       | needs the Drizzle 1.0 major upgrade (relations, `drizzle-kit up`); not covered here |

Hand-written schemas in `src/modules/categories/model.ts`. Before:

```ts
export const CategoryRow = createSelectSchema(categories)
export type Category = Static<typeof CategoryRow>
```

After (`UnwrapSchema` from `elysia`):

```ts
export const CategoryRow = t.Object({
	id: t.String({ format: 'uuid' }),
	name: t.String(),
	createdAt: t.Date(),
	updatedAt: t.Date(),
})
export type Category = UnwrapSchema<typeof CategoryRow>
```

- Use `UnwrapSchema` from `elysia`, not TypeBox's `Static`: in `typebox` 1.x, `Static` of `t.Date()` is the input union `string | number | Date`.
- `src/infra/db/typebox.ts` shrinks to `export type { TSchema } from 'typebox'`.
- A hand-written schema can drift from its table without a type error; keep the columns in the same order as the table to review them side by side.

## 6. Manual items

Each fix below was applied on a copy of this codebase after steps 3–5; with all of them, `bun run typecheck` reports no errors and `bun test` passes.

| Where                                                    | Change                                                                                                                                                                        |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/http/errors.ts` and 6 files that use it             | the codemod renames the project's own `NotFoundError` to `NotFound`; rename it back. Elysia 2 has its own `NotFound` (the route 404), and every other class ends in `Error`   |
| `src/http/plugins/rate-limit.ts`                         | the codemod misses `.onError({ as: 'global' }, ...)`; write `.onError('global', ...)`                                                                                         |
| `docs/snippets/security-1.ts`, `docs/guides/security.md` | the scope `'scoped'` is now `'plugin'`                                                                                                                                        |
| `src/http/schemas/envelope.ts`                           | `TSchema` is no longer exported by `elysia`: `import type { TSchema } from '#infra/db/typebox'`                                                                               |
| `model.ts` files, `docs/recipes/new-module.md`           | `t.Composite([A, B])` becomes `t.Composite(A, B)`                                                                                                                             |
| `src/app.ts`                                             | register a content sniffer once: `setFileTypeDetector(fileTypeFromBlob)` (`file-type`); without it every typed file is rejected                                               |
| `src/modules/files/index.ts`                             | `fileType()` now returns a boolean: `if (!(await fileType(file, types))) throw new UnsupportedMediaTypeError(...)`                                                            |
| `src/http/plugins/error-handler.ts`                      | delete the `InvalidFileType` branch (the export is gone); validation issues are `{ path, message }`, so map `error.all.map(({ path, message }) => ({ path, message }))`       |
| `src/http/plugins/auth-guard.ts`                         | the codemod renames `resolve` to `derive` only in the object macro `auth`; rename it in the `role` and `permission` function macros too, or `user` is untyped on those routes |
| `src/modules/realtime/index.ts`, `service.ts`            | `ws.data.user` is `ws.user`; the `onStart` `server` is `Server \| undefined`, not `\| null`                                                                                   |
| `src/http/errors.ts`                                     | `UnprocessableError.field()` emits `path` without the leading `/`, to match Elysia 2 (see step 7)                                                                             |

## 7. Behavior changes

Seen in the test run (the tests were updated to the new behavior, not weakened):

| Change                                                                                     | Effect on clients                                                                         |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| validation paths are dotted, without the leading `/`: `/title` → `title`                   | **breaking**: clients that read `details[].path` must drop the `/`                        |
| a numeric query constraint now reports its path (`?page=0` → `page`), which 1.4 left empty | the 1.4 limitation in [Validation and errors](../guides/validation-and-errors.md) is gone |
| validation messages are TypeBox 1.x defaults (`must be >= 1`)                              | message texts change; never match on them                                                 |
| `t.File({ type })` with the wrong content is a 422 `VALIDATION_ERROR`, not a 415           | routes that need 415 call `fileType()` in the handler (the files example does)            |
| `app.server` is `undefined` before `listen()`, not `null`                                  | none                                                                                      |

Documented by Elysia, not exercised by these tests; retest if your code relies on them:

| Change                                                                            | Retest                          |
| --------------------------------------------------------------------------------- | ------------------------------- |
| a route schema overrides a guard schema; `schema: 'merge'` keeps both             | routes inside `.guard()` blocks |
| a non-`undefined` `afterHandle` value replaces the response and skips later hooks | custom `afterHandle` hooks      |
| `abortSignal` is on by default; cancelled requests stop between lifecycle stages  | long uploads                    |
| `t.UnionEnum` no longer defaults to its first value                               | optional enum fields            |

## 8. Verify

```bash
bun run lint && bun run typecheck && bun test && bun run build
```

Then run the app (`bun dev`) and open `/docs` to compare the OpenAPI output with the 1.4 version.

## 9. Update the agent skill

Change the version note in `.agents/skills/elysia-boilerplate/SKILL.md` to Elysia 2, and point agents at the `elysiajs` skill instead of `elysiajs-v1` in `AGENTS.md`.

## References

- [Elysia 2.0 announcement](https://elysiajs.com/blog/elysia-20)
- Elysia 2 skill: [migration](../../.agents/skills/elysiajs/references/migration.md), [validation](../../.agents/skills/elysiajs/references/validation.md), [errors](../../.agents/skills/elysiajs/references/errors.md), [drizzle](../../.agents/skills/elysiajs/references/drizzle.md), [websocket](../../.agents/skills/elysiajs/references/websocket.md), [composition](../../.agents/skills/elysiajs/references/composition.md)
- [`@elysia/codemod` on npm](https://www.npmjs.com/package/@elysia/codemod)
- [Upgrading this boilerplate](README.md)
