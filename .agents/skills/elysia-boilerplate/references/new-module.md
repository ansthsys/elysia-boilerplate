# New module

Full recipe: [New module](../../../../docs/recipes/new-module.md). This page is the short form to keep open while editing.

## Files

| File            | Holds                                                                 | Never                                            |
| --------------- | --------------------------------------------------------------------- | ------------------------------------------------ |
| `model.ts`      | schemas and `Static` types: table-derived, bodies, queries, responses | handlers, queries                                |
| `repository.ts` | Drizzle queries; returns rows or `undefined`                          | `#http/*` imports, `AppError`                    |
| `service.ts`    | rules: 404, then 403, then 422; calls other modules' services         | `elysia`, `#infra/db/client`, other repositories |
| `index.ts`      | routes only: `new Elysia({ name: 'module.<name>', prefix: '/api/<name>' })` | `t.*` schemas, queries                      |

Tiny modules may skip files (`health` has no repository).

## Steps

1. Table first: [New table](../../../../docs/recipes/new-table.md) (owner column `userId` with `onDelete` and an index), then `bun run db:generate --name add-<name>` and `bun run db:migrate`.
2. `model.ts`: `createSelectSchema(table)` from `#infra/db/typebox`; bodies as `t.Pick(createInsertSchema(table, refinements), [...])`; list queries as `t.Composite([PageQuery, t.Object({...})])`, or `PageQuery` itself without filters; responses with `Ok(...)` / `Paginated(...)`.
3. `repository.ts`: lists take `limit` and `offset` from `pageWindow(query)` (`#shared`).
4. `service.ts`: throw `NotFoundError`, `ForbiddenError`, `UnprocessableError.field(path, message)` or `ConflictError` from `#http/errors`; check permissions with `can(actor, {...})`. Private rows answer 404, not 403, so ids do not leak.
5. `index.ts`: `.use(authGuard)`, then one route per endpoint with an inline handler and an object-literal hook holding `response: { 200: ..., ...errorResponses(401, 404) }` and `detail: { summary }`.
6. Register with `.use(<name>Module)` in `src/app.ts`, right after `.use(authRoutes)` and before the `// Examples: removable` comment.
7. Permissions only when someone other than the owner may act: `statements` and roles in `src/shared/permissions.ts` ([references/auth.md](auth.md)).
8. Factory in `src/infra/db/factories/<name>.ts`, re-exported from `test/helpers.ts`; tests in `test/<name>.test.ts`.

## Tests

One `describe('METHOD /path')` per route, using `api` and `actingAs(role)` from `test/helpers.ts`:

| Case         | Expected                    |
| ------------ | --------------------------- |
| no session   | 401                         |
| other user   | 403, or 404 if it must not leak |
| missing id   | 404                         |
| invalid body | 422 with `details[0].path`  |
| happy path   | 2xx and the stored values   |

Apply each case where the route has it, and for user-owned rows test that a list returns only the caller's rows. Tests share one database: create your own rows with factories and assert on them. Details: [Testing](../../../../docs/guides/testing.md).

## Check before finishing

```bash
grep -nE "\bt\.[A-Z]" src/modules/<name>/index.ts                      # prints nothing
grep -nE "from 'elysia'|#infra/db/client" src/modules/<name>/service.ts  # prints nothing
bun run lint && bun run typecheck && bun test
```
