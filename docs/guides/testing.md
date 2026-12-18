# Testing

Tests run with `bun test` against a real PostgreSQL database that is dropped and recreated on every run, so no test depends on leftovers. Routes are called through the typed Eden client bound to the app instance: no server, no port. This is core.

| Option                | Use when                                  | You change                      | Details                               |
| --------------------- | ----------------------------------------- | ------------------------------- | ------------------------------------- |
| Route tests (default) | behavior a client relies on               | `test/<module>.test.ts`         | [Writing tests](#writing-tests)       |
| Env-matrix tests      | behavior depends on environment variables | `test/fixtures/<name>.ts`       | [Env-matrix tests](#env-matrix-tests) |
| Unit tests            | a pure function or plugin in isolation    | a local `new Elysia()` instance | [Writing tests](#writing-tests)       |

## How it works

```mermaid
flowchart LR
  A[bun test] --> B[".env.test (NODE_ENV=test)"]
  B --> C["test/setup.ts (preload)"]
  C --> D{"NODE_ENV=test and name ends with _test?"}
  D -- no --> X[Refusing to reset]
  D -- yes --> E["DROP + CREATE database"]
  E --> F[run migrations]
  F --> G[test files]
  G --> H["afterAll: close the client"]
```

| Piece                         | Role                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| `bunfig.toml`                 | `[test] preload = ["./test/setup.ts"]`                                                                 |
| `.env.test`                   | loaded by Bun because `bun test` sets `NODE_ENV=test`; created from `.env.test.example`                |
| `test/setup.ts`               | resets the database named in `DATABASE_URL` through the `postgres` maintenance database, then migrates |
| `test/helpers.ts`             | `api`, the Eden client bound to the app                                                                |
| `test/helpers/run-fixture.ts` | `runFixture(name, env)`, runs `test/fixtures/<name>.ts` in a subprocess                                |

The reset only runs when `NODE_ENV` is `test` and the database name ends with `_test`. Any other database is refused before a query is sent.

## Configuration

| Variable             | Value in `.env.test.example`                             | Description                                 |
| -------------------- | -------------------------------------------------------- | ------------------------------------------- |
| `DATABASE_URL`       | `postgresql://postgres:postgres@localhost:5432/app_test` | Test database; the name must end in `_test` |
| `LOG_LEVEL`          | `silent`                                                 | No log output during tests                  |
| `RATE_LIMIT_ENABLED` | `false`                                                  | Tests never hit the limiter                 |

## Running tests

**Change**

```bash
docker compose up -d
cp .env.test.example .env.test
bun test
```

**Verify**

```bash
bun test && bun test
```

Expected: both runs pass. The second run starts from an empty, freshly migrated database.

**Gotchas**

- Tests share one database during a run. Never assume a table is empty: create your own rows and assert on them or on deltas.
- Build requests by hand with `http://localhost/...`. Very short hosts such as `http://l/x` make every route return 404.

## Writing tests

One `describe` per route (`METHOD /path`) or per unit; test names describe behavior.

```ts
import { describe, expect, it } from 'bun:test'
import { api } from './helpers'

describe('GET /health', () => {
	it('returns ok', async () => {
		const { status, data } = await api.health.get()
		expect(status).toBe(200)
		expect(data?.data.status).toBe('ok')
	})
})
```

Signed-in requests use `actingAs(role)` from `test/helpers.ts` (added with auth). Test data comes from factories in `src/infra/db/factories/` (see [New table](../recipes/new-table.md)).

Add a test when it guards behavior a user relies on, or a bug that could realistically happen. Do not test style or folder layout.

## Env-matrix tests

Behavior that depends on env vars runs in a subprocess, because `src/config/env.ts` reads the environment once at import. Never change `process.env` inside the test process.

```ts
const result = (await runFixture('openapi', { OPENAPI_ENABLED: 'false' })).json()
expect(result.status).toBe(404)
```

The fixture prints one JSON line on stdout. Pass `''` to unset a variable.

## CI

The `test` job in `.github/workflows/ci.yml` starts a `postgres:17-alpine` service container on port 5432, copies `.env.test.example` to `.env.test` and runs `bun test`. The `docker` job builds the image, runs migrations with `bun dist/infra/db/migrate.js`, checks `/health` and verifies that data survives a database container restart.

## Troubleshooting

| Symptom                              | Cause                                                           | Fix                                                                            |
| ------------------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `Refusing to reset "app"`            | `DATABASE_URL` points to a database not ending in `_test`       | Use the value from `.env.test.example`                                         |
| `DATABASE_URL is required`           | `.env.test` is missing                                          | `cp .env.test.example .env.test`                                               |
| `Failed to connect` / `ECONNREFUSED` | PostgreSQL is not running, or another server uses port 5432     | `docker compose up -d`; stop the other server or change the port in both files |
| `bun test` hangs after the last test | A handle is still open (a server, a timer, a second SQL client) | Close it in `afterAll`; never call `listen` in tests                           |

## References

- [Bun test runner](https://bun.com/docs/test/writing)
- [Bun test lifecycle and preload](https://bun.com/docs/test/lifecycle)
- [Eden Treaty](https://elysiajs.com/eden/treaty/overview)
