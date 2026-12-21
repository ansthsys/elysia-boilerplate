# Remove an example

## Goal

Delete an example module you do not need, cleanly: no dead code, no unused tables, no broken tests. Examples are registered in one block in `src/app.ts`, marked `// Examples: removable`.

Some examples depend on others. Remove dependents first:

```
posts-categories ← notifications ← realtime
posts-categories ← audit-log
posts-categories ← cache
posts-categories ← admin (post counts)
jobs ← notifications (queued mail), posts digest (needs posts + admin)
files (independent)
```

To remove them one by one, go in this order: realtime, notifications, audit log, cache, background jobs, admin, files, posts and categories. To drop all of them at once, use [Remove all examples](#remove-all-examples).

## Steps

### Remove all examples

Every example line in a core file sits under a pointer comment (`// Examples: removable` in `src/app.ts`, `// Example: <name>` in `src/index.ts` and `src/infra/auth/index.ts`), so each step is a plain deletion.

1. `src/app.ts`: delete the examples block (from `// Examples: removable` to the end of the chain) and the imports from `#modules/{posts,categories,files,admin,notifications,audit,realtime}/index`.
2. `src/index.ts`: delete the two `// Example: background jobs` lines with the line under each, and the `#jobs/index` import. `src/infra/auth/index.ts`: delete `databaseHooks: welcomeHooks` with its pointer comment, and the `#jobs/welcome` import.
3. Delete `src/modules/{posts,categories,files,admin,notifications,audit,realtime}`, `src/jobs`, `src/worker.ts`, `src/infra/boss.ts`, `src/infra/redis.ts`, `src/infra/db/schema/{categories,posts,files,notifications,audit-logs,relations}.ts`, `src/infra/db/factories/{categories,posts,files}.ts`, `src/infra/db/seeders/{categories,posts}.ts` and `src/mail/{welcome,posts-pending-review,notification}.ts`.
4. `src/infra/db/schema/index.ts`: keep only `export * from './auth'`. `src/infra/db/seeders/index.ts`: keep only `usersSeeder`.
5. `src/shared/permissions.ts`: delete the `post`, `category`, `file` and `audit` statements in `statements` and in the `admin` role; the `member` role becomes `ac.newRole({})`.
6. Delete `JOBS_IN_PROCESS`, `POSTS_DIGEST_ENABLED` and `REDIS_URL` (property and validation) from `src/config/env.ts`, their blocks from `.env.example`, `.env.test.example` and `.env.production.example`, and the Jobs and Cache sections from `docs/reference/env-vars.md`.
7. `bun pm pkg delete scripts.worker`, remove `src/worker.ts` from the `build` script with `bun pm pkg set scripts.build="..."`, then `bun remove pg-boss`.
8. Delete `test/{posts,categories,files,admin,jobs,notifications,audit,realtime,cache}.test.ts` and `test/fixtures/{files-oversize,cache}.ts`; remove the factory re-exports for categories, files and posts from `test/helpers.ts`, and the `adminOverview` / `auditList` checks from `test/fixtures/auth-matrix.ts` and `test/auth-matrix.test.ts`.
9. Delete `docs/examples/*.md`, `docs/guides/background-jobs.md`, `docs/guides/scheduling.md` and `docs/recipes/new-job.md`. In `README.md`, every page under `docs/` and the `elysia-boilerplate` skill, delete the lines that link to them (example links sit on their own line), and the Jobs section of the skill's `references/jobs-and-mail.md`. Delete the example rows in `docs/reference/feature-coverage.md`, the `(example...)` lines in `docs/getting-started/project-structure.md`, the Redis lines in `docs/getting-started/installation.md`, the `worker` script row and `src/worker.ts` in `docs/reference/scripts.md`, the `queueMail` line in `docs/guides/logging.md`, and the worker lines (`worker.js`, `JOBS_IN_PROCESS`) in `docs/deployment/*.md`.
10. Migrations:
    - existing project with data: `bun run db:generate --name remove-examples` and review the `DROP TABLE` statements, then `DROP SCHEMA pgboss CASCADE` once;
    - fresh project: delete `drizzle/` and run `bun run db:generate --name init`.
11. Remove the `redis` service and `redis_data` volume from `docker-compose.yml`, the `redis` service from the `test` job in `.github/workflows/ci.yml`, and the `worker` service from `compose.prod.yml`.
12. `bun run format`, then run the checks in [Verify](#verify).

### Generic procedure

1. Remove the example's `.use(...)` lines from the examples block in `src/app.ts`.
2. Delete its module folder(s) in `src/modules/`, its schema files, factories and seeders.
3. Remove its exports from `src/infra/db/schema/index.ts`, its relations from `relations.ts`, and its seeders from `seeders/index.ts`.
4. Remove permission statements that only it uses from `src/shared/permissions.ts`.
5. Generate a migration that drops its tables: `bun run db:generate --name remove-<example>`; review the SQL.
6. Delete its tests, fixtures and docs pages; remove its rows from `docs/reference/feature-coverage.md` and every line that links to its pages (`grep -rn "examples/<name>" README.md docs`).
7. Run the checks.

### Posts and categories

1. In `src/app.ts`, remove `.use(categoriesModule)` and `.use(postsModule)` and their imports.
2. Delete `src/modules/posts/`, `src/modules/categories/`, `src/infra/db/schema/{posts,categories}.ts`, `src/infra/db/factories/{posts,categories}.ts` and `src/infra/db/seeders/{posts,categories}.ts`.
3. Remove their exports from `src/infra/db/schema/index.ts` and delete `postsRelations` / `categoriesRelations` from `relations.ts`; remove `categoriesSeeder` and `postsSeeder` from `seeders/index.ts`; remove the factory re-exports from `test/helpers.ts`.
4. Remove the `post` and `category` statements from `statements` and the roles in `src/shared/permissions.ts`.
5. `bun run db:generate --name remove-posts` (drops `posts`, `categories` and the `post_status` enum).
6. Delete `test/posts.test.ts`, `test/categories.test.ts`, `docs/examples/posts-categories.md` and its coverage row.
7. Remove the dependent examples first: notifications, realtime, audit log, cache, admin post counts and the posts digest job.

`optionalUser()` in `src/http/plugins/auth-guard.ts` is core; keep it.

### Files

1. In `src/app.ts`, remove `.use(filesModule)` and its import.
2. Delete `src/modules/files/`, `src/infra/db/schema/files.ts` and `src/infra/db/factories/files.ts`.
3. Remove its export from `src/infra/db/schema/index.ts`, `filesRelations` (and the `files` import) from `relations.ts`, and the factory re-export from `test/helpers.ts`.
4. Remove the `file` statement from `statements` and from the `admin` role in `src/shared/permissions.ts`.
5. `bun run db:generate --name remove-files` (drops `files`). Stored bytes are not deleted: clean `STORAGE_PATH` or the bucket prefix `files/` yourself.
6. Delete `test/files.test.ts`, `test/fixtures/files-oversize.ts`, `docs/examples/files.md` and its coverage row. Delete the line that links to the page in `README.md` and `docs/README.md`, and the sentence "The files example implements upload and download..." in `docs/guides/storage.md`.
7. If the admin example stays, remove the file counts from its overview:
   - `src/modules/admin/service.ts`: drop `FileService.stats()` from `overview()` and the `#modules/files/service` import;
   - `src/modules/admin/model.ts`: drop the `files` property of `AdminOverview`;
   - `test/admin.test.ts`: drop the `createFile` call and the two `files` assertions;
   - `docs/examples/admin.md`: drop `files: { total, totalBytes }` from the overview response.

### Admin

1. In `src/app.ts`, remove `.use(adminModule)` and its import.
2. Delete `src/modules/admin/`.
3. Remove `countByStatus` from the posts service and repository and `stats` from the files service and repository if nothing else uses them.
4. Delete `test/admin.test.ts`, the `adminOverview` check in `test/fixtures/auth-matrix.ts` and `test/auth-matrix.test.ts`, `docs/examples/admin.md` and its coverage row.
5. Remove or rewire the posts digest job first: it uses `AdminService.listAdminEmails()`.

Better Auth's admin plugin stays; `ADMIN_ENABLED` controls it.

### Background jobs

1. In `src/index.ts`, delete the `startJobs(...)` and `stopJobs()` lines (each under `// Example: background jobs`) and the import.
2. In `src/infra/auth/index.ts`, delete `databaseHooks: welcomeHooks` (under its pointer comment) and the import.
3. Delete `src/jobs/`, `src/infra/boss.ts`, `src/worker.ts`, `src/mail/welcome.ts` and `src/mail/posts-pending-review.ts`.
4. Remove `JOBS_IN_PROCESS` and `POSTS_DIGEST_ENABLED` from `src/config/env.ts`, `.env.example`, `.env.test.example`, `.env.production.example` and the environment reference.
5. `bun pm pkg delete scripts.worker`, drop `src/worker.ts` from the `build` script, then `bun remove pg-boss`. Remove the `worker` service from `compose.prod.yml` and the worker lines from `docs/deployment/*.md`.
6. Remove `PostService.listPendingReview()` and `AdminService.listAdminEmails()` if nothing else uses them.
7. Delete `test/jobs.test.ts`, `docs/guides/background-jobs.md`, `docs/guides/scheduling.md`, `docs/recipes/new-job.md`, `docs/examples/background-jobs.md` and their coverage rows. Drop the `pgboss` schema in existing databases: `DROP SCHEMA pgboss CASCADE`.
8. Notifications queue their emails with `queueMail`: remove them first, or switch them to `sendMail`.

### Notifications

1. Remove the realtime example first (it pushes notifications).
2. In `src/modules/posts/service.ts`, delete the `NotificationService.notify(...)` call in `publish` (under its pointer comment) and the import.
3. In `src/app.ts`, remove `.use(notificationsModule)` and its import.
4. Delete `src/modules/notifications/`, `src/infra/db/schema/notifications.ts` and `src/mail/notification.ts`; remove the export and `notificationsRelations`.
5. `bun run db:generate --name remove-notifications` (drops `notifications`).
6. Delete `test/notifications.test.ts`, `docs/examples/notifications.md` and its coverage row.

### Audit log

1. Delete the `AuditService.record(...)` calls and the `AuditService` imports in `src/modules/posts/service.ts` and `src/modules/categories/service.ts` (`grep -rn AuditService src`). The `actor` parameters can stay.
2. In `src/app.ts`, remove `.use(auditModule)` and its import.
3. Delete `src/modules/audit/` and `src/infra/db/schema/audit-logs.ts`; remove its export.
4. Remove the `audit` statement from `src/shared/permissions.ts`.
5. `bun run db:generate --name remove-audit-logs` (drops `audit_logs`).
6. Delete `test/audit.test.ts`, the `auditList` check in the auth-matrix fixture and test, `docs/examples/audit-log.md` and its coverage row.

### Realtime

1. In `src/modules/notifications/service.ts`, delete the `RealtimeService.publishToUser(...)` call (under its pointer comment) and the import.
2. In `src/app.ts`, remove `.use(realtimeModule)` and its import.
3. Delete `src/modules/realtime/`, `test/realtime.test.ts`, `docs/examples/realtime.md` and its coverage rows.

### Cache

1. In `src/modules/posts/service.ts`, delete the cache block (under `// Example: cache`), restore `listPublished` to the plain repository call, and delete the `invalidateLists()` calls and the `redis` import.
2. Delete `src/infra/redis.ts`; remove `REDIS_URL` from `src/config/env.ts`, `.env.example` and the environment reference.
3. Remove the `redis` service and the `redis_data` volume from `docker-compose.yml`, and the `redis` service from the `test` job in `.github/workflows/ci.yml`.
4. Delete `test/cache.test.ts`, `test/fixtures/cache.ts`, `docs/examples/cache.md` and its coverage row.

## Verify

```bash
bun run lint && bun run typecheck && bun test && bun run build
```

Expected: everything passes, and `/docs/json` no longer lists the removed tags.

## References

- [New module](new-module.md)
- [New table](new-table.md)
