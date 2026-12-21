# New module

## Goal

Add a feature module, for example `bookmarks` (each user saves, lists and deletes their own links): four files with one job each, registered in `src/app.ts`, with tests and docs. `src/modules/posts` is the full reference implementation.

| File            | Holds                                         | Never                                                     |
| --------------- | --------------------------------------------- | --------------------------------------------------------- |
| `model.ts`      | schemas and types                             | logic                                                     |
| `repository.ts` | queries; returns rows or `undefined`          | `#http/*`, `AppError`                                     |
| `service.ts`    | rules and orchestration; throws `AppError`s   | `elysia`, `#infra/db/client`, other modules' repositories |
| `index.ts`      | the controller: guards, schemas, status codes | `t.*`, queries, rules                                     |

## Steps

### 1. Create the table

Follow [New table](new-table.md) steps 1–4 and 6: `src/infra/db/schema/bookmarks.ts` with a `userId` owner column, export it, `bun run db:generate --name add-bookmarks`, `bun run db:migrate`, and a factory. Its step 5 (schemas) happens in step 3 below.

### 2. Create the four files

```bash
mkdir src/modules/bookmarks
touch src/modules/bookmarks/{index,model,service,repository}.ts
```

Write them from the shapes in steps 3–6. Copy individual functions from `src/modules/posts` when you need them; copying the whole module brings caching, audit, notifications and publishing that a new module rarely needs.

### 3. Write the schemas in `model.ts`

Four sections, in this order: table-derived (`createSelectSchema`), request bodies (`t.Pick(createInsertSchema(...), [...])`), queries (`t.Composite([PageQuery, ...])`), responses (`Ok(...)`, `Paginated(...)`). Export a `Static` type for each.

A list without filters uses the shared query directly: `export const BookmarkListQuery = PageQuery`.

### 4. Write the repository

Queries only, with `db` and the table. Return the row or `undefined`; let the service decide what a missing row means. For lists, take `limit` and `offset` from `pageWindow(query)` (`#shared`): it applies the `PageQuery` defaults, which the static type leaves optional.

### 5. Write the service

- Load the resource first and throw `NotFoundError` (404), then check ownership or `can()` (403), then validate references (`UnprocessableError.field`, 422).
- Answer 404 instead of 403 when the caller must not learn that the row exists (private rows such as another user's bookmark or a draft); 403 when the row is visible but the action is not allowed.
- Call other modules through their services (`CategoryService.exists(id)`), never their repositories.
- Translate unique violations into `ConflictError` (409).

### 6. Write the controller

```ts
export const bookmarksModule = new Elysia({ name: 'module.bookmarks', prefix: '/api/bookmarks' })
	.use(authGuard)
	.post('/', async ({ body, user, status }) => status(201, ok(await BookmarkService.create(user, body))), {
		auth: true,
		body: BookmarkCreate,
		response: { 201: BookmarkResponse, ...errorResponses(401) },
		detail: { summary: 'Create a bookmark' },
	})
```

Add `detail: { tags: ['Bookmarks'] }` to the constructor options so the routes group in the OpenAPI UI. Inline handlers, an object literal as the third argument, `response` with `errorResponses(...)` and `detail.summary` on every route, no comments between route arguments.

### 7. Register it in `src/app.ts`

Add `.use(bookmarksModule)` right after `.use(authRoutes)`, before the `// Examples: removable` comment, so removing the examples never touches it.

Import it with the folder index spelled out, among the other module imports: `import { bookmarksModule } from '#modules/bookmarks/index'`. The `#*` alias maps to `./src/*.ts`, so `#modules/bookmarks` alone does not resolve.

### 8. Add permissions if needed

Only when someone other than the owner may act, for example an admin who deletes any bookmark. Owner-only modules need no permission; the ownership check in the service is enough.

New resources or actions go into `statements` and the roles in `src/shared/permissions.ts` (see [Auth → Roles and permissions](../guides/auth.md#roles-and-permissions)).

### 9. Add a factory and a seeder

`src/infra/db/factories/bookmarks.ts` (`buildBookmark`, `createBookmark`; see [New table → Add a factory](new-table.md#6-add-a-factory) for an owner column), re-exported from `test/helpers.ts` with `export * from '#infra/db/factories/bookmarks'`. Optionally `src/infra/db/seeders/bookmarks.ts`, appended to `seeders/index.ts`.

### 10. Write tests

`test/bookmarks.test.ts`, one `describe` per route, with at least:

| Case         | Expected                         |
| ------------ | -------------------------------- |
| no session   | 401                              |
| other user   | 403 (or 404 if it must not leak) |
| missing id   | 404                              |
| invalid body | 422 with `details[0].path`       |
| happy path   | 2xx and the stored values        |

Apply each case where the route has it: a create route has no missing id, a list has no body. For user-owned rows, also test that a list returns only the caller's rows.

### 11. Docs, coverage, changelog

A page in `docs/` if users need one, and a line under `## [Unreleased]` in `CHANGELOG.md` (if you keep one). `docs/reference/feature-coverage.md` lists framework and boilerplate capabilities, not product modules: add a row only for a reusable capability. Run `bun run format` after editing a markdown table; Biome realigns its columns.

> **Checklist before the PR**
> - [ ] `grep -nE "\bt\.[A-Z]" src/modules/bookmarks/index.ts` prints nothing.
> - [ ] `grep -nE "from 'elysia'|#infra/db/client" src/modules/bookmarks/service.ts` prints nothing.
> - [ ] Every route has `response`, `errorResponses(...)` and `detail.summary`.
> - [ ] 404 is checked before 403 in every service method that loads a resource.
> - [ ] `bun run lint && bun run typecheck && bun test` pass.

## Verify

With `bun dev` running in another terminal:

```bash
bun test test/bookmarks.test.ts
curl -s localhost:3000/docs/json | grep -c '"Bookmarks"'
```

## References

- [Posts and categories example](../examples/posts-categories.md)
- [Validation and errors](../guides/validation-and-errors.md)
- [Elysia: plugin](https://elysiajs.com/essential/plugin)
