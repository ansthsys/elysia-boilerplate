# Switch database

> **Switching databases is a schema and data migration, not a configuration change.** Every table, migration, the auth tables, the test setup and the background jobs are affected.

## Goal

Run the app on MySQL or SQLite instead of PostgreSQL. Stay on PostgreSQL unless a hard constraint forces the change.

## Steps

### 1. Install the driver

| Database | Command                            |
| -------- | ---------------------------------- |
| MySQL    | `bun add --exact mysql2@<version>` |
| SQLite   | none: `bun:sqlite` is built in     |

### 2. Replace `src/infra/db/client.ts`

MySQL:

```ts
import { drizzle } from 'drizzle-orm/mysql2'
import mysql from 'mysql2/promise'
import { env } from '#config/env'
import * as schema from './schema'

export const client = mysql.createPool(env.DATABASE_URL)
export const db = drizzle({ client, schema, casing: 'snake_case', mode: 'default' })
export const closeDatabase = () => client.end()
```

SQLite:

```ts
import { Database } from 'bun:sqlite'
import { drizzle } from 'drizzle-orm/bun-sqlite'
import { env } from '#config/env'
import * as schema from './schema'

export const client = new Database(env.DATABASE_URL.replace(/^file:/, ''))
export const db = drizzle({ client, schema, casing: 'snake_case' })
export const closeDatabase = async () => client.close()
```

Change the `DATABASE_URL` rule in `src/config/env.ts` (`mysql://` or `file:`), and the migrator import in `src/infra/db/migrate.ts` to `drizzle-orm/mysql2/migrator` or `drizzle-orm/bun-sqlite/migrator`.

### 3. Replace `pg-core` in `src/infra/db/schema/*`

Imports move from `drizzle-orm/pg-core` to `drizzle-orm/mysql-core` (`mysqlTable`) or `drizzle-orm/sqlite-core` (`sqliteTable`).

| PostgreSQL                          | MySQL                                                           | SQLite                                         |
| ----------------------------------- | --------------------------------------------------------------- | ---------------------------------------------- |
| `uuid().defaultRandom()`            | `varchar({ length: 36 }).$defaultFn(() => crypto.randomUUID())` | `text().$defaultFn(() => crypto.randomUUID())` |
| `timestamp({ withTimezone: true })` | `datetime()` (store UTC)                                        | `integer({ mode: 'timestamp' })`               |
| `jsonb()`                           | `json()`                                                        | `text({ mode: 'json' })`                       |
| `pgEnum(...)`                       | `mysqlEnum(...)`                                                | `text({ enum: [...] })`                        |
| `.returning()`                      | not supported: re-select by id                                  | supported                                      |

Repositories that use `.returning()` need a follow-up select on MySQL.

### 4. Update `drizzle.config.ts`

Set `dialect: 'mysql'` or `dialect: 'sqlite'` (for SQLite, `dbCredentials: { url: 'file:./data.db' }`).

### 5. Update Better Auth

In `src/infra/auth/index.ts`, change `drizzleAdapter(db, { provider: 'mysql' })` or `provider: 'sqlite'`, then regenerate the auth tables:

```bash
bun run auth:generate
```

### 6. Regenerate migrations

```bash
rm -rf drizzle
bun run db:generate --name initial
bun run db:migrate
```

### 7. Background jobs

pg-boss requires PostgreSQL. Either keep a PostgreSQL database only for jobs, or remove the jobs example ([Remove an example](remove-an-example.md)).

### 8. Tests, compose and CI

| File                            | Change                                                                                    |
| ------------------------------- | ----------------------------------------------------------------------------------------- |
| `test/setup.ts`                 | MySQL: `DROP DATABASE` / `CREATE DATABASE` through `mysql2`; SQLite: delete the test file |
| `docker-compose.yml`            | replace the `postgres` service with `mysql:8`, or remove it for SQLite                    |
| `.github/workflows/ci.yml`      | replace the `postgres` service in the `test` and `docker` jobs                            |
| `src/modules/health/service.ts` | keep `SELECT 1` through the new `client`                                                  |

### 9. Move the data

Export from PostgreSQL and import into the new database with a migration tool such as [pgloader](https://pgloader.io/) (PostgreSQL → MySQL needs a reverse tool) or table-by-table CSV (`\copy ... to 'x.csv' csv header`). Verify row counts per table afterwards.

## Verify

```bash
bun run typecheck && bun test
```

Expected: every test passes against the new database.

## References

- [Drizzle: MySQL](https://orm.drizzle.team/docs/get-started-mysql)
- [Drizzle: Bun SQLite](https://orm.drizzle.team/docs/connect-bun-sqlite)
- [Better Auth: Drizzle adapter](https://www.better-auth.com/docs/adapters/drizzle)
- [pg-boss](https://github.com/timgit/pg-boss)
