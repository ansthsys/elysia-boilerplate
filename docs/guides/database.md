# Database

The app uses PostgreSQL only, through [Drizzle ORM](https://orm.drizzle.team) on Bun's built-in SQL client. One connection pool (`client` in `src/infra/db/client.ts`) is shared by Drizzle and by the libraries added later (Better Auth, pg-boss). This is core.

| Option                          | Use when                                        | You change                             | Details                                          |
| ------------------------------- | ----------------------------------------------- | -------------------------------------- | ------------------------------------------------ |
| Local Docker Postgres (default) | development and tests                           | nothing (`docker compose up -d`)       | [Configuration](#configuration)                  |
| Managed Postgres                | production on Neon, Supabase, RDS, Railway, ... | `DATABASE_URL`                         | [Configuration](#configuration)                  |
| Another database                | you must run on MySQL or SQLite                 | client, schema, migrations, auth, jobs | [Switch database](../recipes/switch-database.md) |

## How it works

| File                       | Role                                                                  |
| -------------------------- | --------------------------------------------------------------------- |
| `src/infra/db/client.ts`   | `client` (`new SQL(DATABASE_URL)`), `db` (Drizzle), `closeDatabase()` |
| `src/infra/db/schema/*.ts` | one file per table, re-exported from `schema/index.ts`                |
| `drizzle.config.ts`        | drizzle-kit settings (schema path, `drizzle/` output, snake_case)     |
| `drizzle/`                 | generated SQL migrations, committed                                   |
| `src/infra/db/migrate.ts`  | `runMigrations()` and the `db:migrate` command                        |
| `src/infra/db/seed.ts`     | the `db:seed` command                                                 |

The client connects lazily: importing it opens no connection. `casing: 'snake_case'` maps `createdAt` in code to `created_at` in SQL.

```mermaid
flowchart LR
  A[edit schema] --> B[bun run db:generate]
  B --> C[review SQL in drizzle/]
  C --> D[commit]
  D --> E["db:migrate (release step)"]
  E --> F[start the app]
```

## Configuration

| Variable       | Default | Required | Description                                     |
| -------------- | ------- | -------- | ----------------------------------------------- |
| `DATABASE_URL` | —       | yes      | `postgres://` or `postgresql://` connection URL |

Managed providers usually require TLS. Add it to the URL:

```bash
DATABASE_URL=postgresql://user:password@host:5432/app?sslmode=require
```

## Migrations

**Change**

```bash
bun run db:generate --name add-categories   # writes drizzle/<n>_add-categories.sql
bun run db:migrate                          # applies pending migrations
```

Review every generated SQL file before committing it. Never edit or hand-write migrations.

In production, migrations are a release step, never part of app startup, so several instances never race on the same migration. With the Docker image:

```bash
docker compose run --rm api bun dist/infra/db/migrate.js   # illustrative production command
```

**Verify**

```bash
bun run db:migrate
```

Expected: `migrations applied`.

**Gotchas**

- There are no down migrations. To undo a change, change the schema and generate a new forward migration.
- Destructive changes (dropping or renaming a column) need two releases when old and new app versions run side by side: first stop using the column, then drop it.

## Seeding

```bash
bun run db:seed              # every seeder, in order
bun run db:seed categories   # only the named seeders
```

An unknown name fails and lists the available seeders. `NODE_ENV=production` is refused unless `--force` is passed, because seeders use dev-only factories. See [New table](../recipes/new-table.md) for the seeder pattern.

## Queries

Queries live in a module's `repository.ts` and return rows or `undefined`. Services never import `db`.

```ts
const [row] = await db.insert(categories).values(input).returning()
```

```ts
await db.transaction(async (tx) => {
	const [post] = await tx.insert(posts).values(input).returning()
	await tx.insert(auditLogs).values({ action: 'post.create', targetId: post?.id })
})
```

Postgres-native types (`jsonb`, `numeric`, enums through `pgEnum`, arrays) are fine; the project does not aim for database portability.

## Customizing

Pool options go into the `SQL` constructor in `src/infra/db/client.ts`:

```ts
export const client = new SQL({ url: env.DATABASE_URL, max: 20, idleTimeout: 30 })
```

To use another Postgres driver, change three lines in the same file:

| Driver            | Install            | Client                                             | Drizzle import              |
| ----------------- | ------------------ | -------------------------------------------------- | --------------------------- |
| Bun SQL (default) | built in           | `new SQL(env.DATABASE_URL)`                        | `drizzle-orm/bun-sql`       |
| postgres.js       | `bun add postgres` | `postgres(env.DATABASE_URL)`                       | `drizzle-orm/postgres-js`   |
| node-postgres     | `bun add pg`       | `new Pool({ connectionString: env.DATABASE_URL })` | `drizzle-orm/node-postgres` |

Also switch the migrator import to the matching `.../migrator` path in `src/infra/db/migrate.ts`, and `closeDatabase()` to the driver's `end()`.

## Troubleshooting

| Symptom                                           | Cause                                                    | Fix                                                                                   |
| ------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `relation "..." does not exist`                   | Migrations were not applied to this database             | `bun run db:migrate`                                                                  |
| SSL or certificate errors with a managed provider | TLS is required but not requested                        | Add `?sslmode=require` to `DATABASE_URL`                                              |
| `too many connections` on serverless              | Every instance opens its own pool                        | Use the provider's pooler URL (PgBouncer / Supavisor / Neon pooler) and a small `max` |
| `/health` shows `"database": "fail"`              | The database is unreachable or the credentials are wrong | Check `DATABASE_URL`, then `docker compose ps` locally                                |

## References

- [Drizzle with Bun SQL](https://orm.drizzle.team/docs/connect-bun-sql)
- [Drizzle Kit](https://orm.drizzle.team/docs/kit-overview)
- [Bun SQL](https://bun.com/docs/runtime/sql)
- [PostgreSQL connection URIs](https://www.postgresql.org/docs/current/libpq-connect.html#LIBPQ-CONNSTRING-URIS)
