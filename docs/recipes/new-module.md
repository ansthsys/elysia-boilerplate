# New module

## Goal

Add a feature module, for example `bookmarks`, by copying the shape of `src/modules/posts`: four files with one job each, registered in `src/app.ts`, with tests and docs.

| File            | Holds                                         | Never                                                     |
| --------------- | --------------------------------------------- | --------------------------------------------------------- |
| `model.ts`      | schemas and types                             | logic                                                     |
| `repository.ts` | queries; returns rows or `undefined`          | `#http/*`, `AppError`                                     |
| `service.ts`    | rules and orchestration; throws `AppError`s   | `elysia`, `#infra/db/client`, other modules' repositories |
| `index.ts`      | the controller: guards, schemas, status codes | `t.*`, queries, rules                                     |

## Steps

### 1. Create the table

Follow [New table](new-table.md): `src/infra/db/schema/bookmarks.ts`, export it, `bun run db:generate --name add-bookmarks`, `bun run db:migrate`.

### 2. Copy the four files

```bash
mkdir src/modules/bookmarks
cp src/modules/posts/{index,model,service,repository}.ts src/modules/bookmarks/
```

Rename `Post`/`post`/`posts` to `Bookmark`/`bookmark`/`bookmarks` and delete what you do not need. If you removed the examples, create the four files from the shapes in steps 3–6 instead.

### 3. Write the schemas in `model.ts`

Four sections, in this order: table-derived (`createSelectSchema`), request bodies (`t.Pick(createInsertSchema(...), [...])`), queries (`t.Composite([PageQuery, ...])`), responses (`Ok(...)`, `Paginated(...)`). Export a `Static` type for each.

### 4. Write the repository

Queries only, with `db` and the table. Return the row or `undefined`; let the service decide what a missing row means. For lists, take `limit` and `offset` from `pageWindow(query)` (`#shared`): it applies the `PageQuery` defaults, which the static type leaves optional.

### 5. Write the service

- Load the resource first and throw `NotFoundError` (404), then check ownership or `can()` (403), then validate references (`UnprocessableError.field`, 422).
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

Add `.use(bookmarksModule)` after the core modules (and outside the examples block, which is removable).

### 8. Add permissions if needed

New resources or actions go into `statements` and the roles in `src/shared/permissions.ts` (see [Auth → Roles and permissions](../guides/auth.md#roles-and-permissions)).

### 9. Add a factory and a seeder

`src/infra/db/factories/bookmarks.ts` (`buildBookmark`, `createBookmark`), and optionally `src/infra/db/seeders/bookmarks.ts` appended to `seeders/index.ts`.

### 10. Write tests

`test/bookmarks.test.ts`, one `describe` per route, with at least:

| Case         | Expected                         |
| ------------ | -------------------------------- |
| no session   | 401                              |
| other user   | 403 (or 404 if it must not leak) |
| missing id   | 404                              |
| invalid body | 422 with `details[0].path`       |
| happy path   | 2xx and the stored values        |

### 11. Docs, coverage, changelog

A page in `docs/` if users need one, a row in `docs/reference/feature-coverage.md` and a line under `## [Unreleased]` in `CHANGELOG.md` (if you keep one).

> **Checklist before the PR**
> - [ ] `grep -nE "\bt\.[A-Z]" src/modules/bookmarks/index.ts` prints nothing.
> - [ ] `grep -nE "from 'elysia'|#infra/db/client" src/modules/bookmarks/service.ts` prints nothing.
> - [ ] Every route has `response`, `errorResponses(...)` and `detail.summary`.
> - [ ] 404 is checked before 403 in every service method that loads a resource.
> - [ ] `bun run lint && bun run typecheck && bun test` pass.

## Verify

```bash
bun test test/bookmarks.test.ts
curl -s localhost:3000/docs/json | grep -c '"Bookmarks"'
```

## References

- [Posts and categories example](../examples/posts-categories.md)
- [Validation and errors](../guides/validation-and-errors.md)
- [Elysia: plugin](https://elysiajs.com/essential/plugin)
