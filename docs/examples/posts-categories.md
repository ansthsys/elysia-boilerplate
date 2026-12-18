# Posts and categories

The reference example every new module copies: CRUD, ownership, permissions, pagination with filters, a review workflow, field-level foreign-key errors, unique constraints and the 404-before-403 rule. It is an example: remove it with the [removal recipe](../recipes/remove-an-example.md#posts-and-categories).

| Demonstrates                                   | Where                                                                   |
| ---------------------------------------------- | ----------------------------------------------------------------------- |
| Table-derived schemas, request bodies, queries | `src/modules/posts/model.ts`, `src/modules/categories/model.ts`         |
| Queries only, rows or `undefined`              | `src/modules/*/repository.ts`                                           |
| Rules: ownership, `can()`, 404 → 403 → 422     | `src/modules/posts/service.ts`                                          |
| Cross-module call through a service            | `PostService` → `CategoryService.exists()`                              |
| Unique constraint → 409                        | `src/modules/categories/service.ts`                                     |
| Guards `auth`, `permission`; optional user     | `src/modules/*/index.ts`, `optionalUser()` in `auth-guard.ts`           |
| Pagination + filters                           | `PostListQuery`, `MyPostsQuery`                                         |
| Factories and seeders                          | `src/infra/db/factories/{categories,posts}.ts`, `src/infra/db/seeders/` |

## How it works

```mermaid
erDiagram
  users ||--o{ posts : writes
  categories |o--o{ posts : groups
  posts {
    uuid id
    text author_id
    uuid category_id
    text title
    text body
    post_status status
    timestamptz published_at
  }
  categories {
    uuid id
    text name "unique"
  }
```

Deleting a user deletes their posts; deleting a category sets `category_id` to `null` on its posts.

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> pending_review: author (PATCH status)
  pending_review --> draft: author (PATCH status)
  pending_review --> published: editor (POST /:id/publish)
  draft --> published: editor (POST /:id/publish)
```

## Configuration

No environment variables. With `ADMIN_ENABLED=false`, the `permission` routes (category writes, publish) answer 404 and only authors manage their own posts.

## Endpoints

**Categories** (`/api/categories`, tag `Categories`)

| Method | Path   | Guard                                  | Success                   | Errors                  |
| ------ | ------ | -------------------------------------- | ------------------------- | ----------------------- |
| GET    | `/`    | public                                 | 200, all, ordered by name | —                       |
| POST   | `/`    | `permission: { category: ['create'] }` | 201                       | 401, 403, 404, 409, 422 |
| PATCH  | `/:id` | `permission: { category: ['update'] }` | 200                       | 401, 403, 404, 409, 422 |
| DELETE | `/:id` | `permission: { category: ['delete'] }` | 204                       | 401, 403, 404           |

**Posts** (`/api/posts`, tag `Posts`)

| Method | Path           | Guard                              | Success                                                                 | Errors             |
| ------ | -------------- | ---------------------------------- | ----------------------------------------------------------------------- | ------------------ |
| GET    | `/`            | public                             | 200, published only; `page`, `perPage`, `q`, `categoryId`; newest first | 422                |
| GET    | `/mine`        | `auth: true`                       | 200, the caller's posts in any status; `status` filter                  | 401                |
| GET    | `/:id`         | public                             | 200 if published, or for its author / an editor                         | 404                |
| POST   | `/`            | `auth: true`                       | 201, `status` `draft` (default) or `pending_review`                     | 401, 422           |
| PATCH  | `/:id`         | `auth: true`                       | 200, author or `can(post:update)`                                       | 401, 403, 404, 422 |
| DELETE | `/:id`         | `auth: true`                       | 204, author or `can(post:delete)`                                       | 401, 403, 404      |
| POST   | `/:id/publish` | `permission: { post: ['update'] }` | 200, `status=published`, `publishedAt` set                              | 401, 403, 404, 409 |

## Rules

| Rule                                                | Result                                                                    |
| --------------------------------------------------- | ------------------------------------------------------------------------- |
| Post does not exist                                 | 404, always checked first                                                 |
| Not the author and no `post:update` / `post:delete` | 403                                                                       |
| Draft or pending post seen by anyone else           | 404, so its existence does not leak                                       |
| Unknown `categoryId` in the body                    | 422 on `/categoryId`                                                      |
| Author sets `status: published` via PATCH           | 422 on `/status`; editors publish with `POST /:id/publish`                |
| Duplicate category name                             | 409 (checked first, and a unique violation from the insert is translated) |
| Publishing an already published post                | 409                                                                       |

`GET /api/posts/:id` loads the session only when the post is not published, so public reads stay cheap.

## Customizing

| Change                 | Where                                                                               |
| ---------------------- | ----------------------------------------------------------------------------------- |
| Title or body limits   | refinements in `PostInsert` (`src/modules/posts/model.ts`)                          |
| Another status         | `postStatus` enum, then `bun run db:generate`; the `PostStatus` schema              |
| Search on the body too | `listPublished` in `src/modules/posts/repository.ts` (`or(ilike(...), ilike(...))`) |
| Who may publish        | the `post` statements in `src/shared/permissions.ts`                                |

**Verify**

```bash
bun test test/posts.test.ts test/categories.test.ts
```

## Removing

Follow [Remove an example → Posts and categories](../recipes/remove-an-example.md#posts-and-categories). Examples that depend on posts (notifications, audit log, cache, admin post counts, the posts digest job) must go first.

## Troubleshooting

| Symptom                            | Cause                                                             | Fix                                          |
| ---------------------------------- | ----------------------------------------------------------------- | -------------------------------------------- |
| 404 for a post that exists         | It is a draft or pending, and you are not its author or an editor | Sign in as the author, or publish it         |
| Category routes answer 404         | `ADMIN_ENABLED=false` hides `permission` routes                   | Enable admin, or change the guard            |
| Eden requires `page` and `perPage` | The client types treat fields with defaults as required           | Pass them; plain HTTP requests may omit them |

## References

- [Drizzle: relations](https://orm.drizzle.team/docs/relations)
- [Elysia: guard and macro](https://elysiajs.com/patterns/macro)
- [New module recipe](../recipes/new-module.md)
