# Environment variables

Every variable the app reads, grouped by area. Bun loads them from `.env` and `.env.<NODE_ENV>`; `src/config/env.ts` is the only module that parses them, and it reports every invalid value together in one startup error.

`.env.example` lists every variable with its default. `.env.test.example` holds the values used by `bun test` and CI. See [Configuration](../getting-started/configuration.md) for the load order.

## App

| Variable   | Default                 | Required        | Description                                                         |
| ---------- | ----------------------- | --------------- | ------------------------------------------------------------------- |
| `NODE_ENV` | `development`           | no              | `development`, `test` or `production`                               |
| `HOST`     | `0.0.0.0`               | no              | Interface the server binds to                                       |
| `PORT`     | `3000`                  | no              | Port the server listens on, 1–65535                                 |
| `APP_NAME` | `Elysia Boilerplate`    | no              | Display name used in API info and generated documentation           |
| `APP_URL`  | `http://localhost:3000` | production: yes | Public base URL, without a trailing slash; `https://` in production |

## Logging

| Variable    | Default                                | Required | Description                                                    |
| ----------- | -------------------------------------- | -------- | -------------------------------------------------------------- |
| `LOG_LEVEL` | `info` (`silent` when `NODE_ENV=test`) | no       | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent` |
