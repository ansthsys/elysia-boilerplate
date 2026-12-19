# Vercel

Vercel runs the API as a function on its Bun runtime (beta): each request starts or reuses an instance, and nothing runs between requests. The HTTP API, auth, email and S3 storage work; anything that needs a long-running process does not. This setup is secondary to the long-running ones and is not verified in CI without a Vercel token.

| Option                    | Use when                                    | You change                      | Details                                                                 |
| ------------------------- | ------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------- |
| Vercel function (default) | request/response API, low or spiky traffic  | `vercel.json`, project env      | [Setup](#setup)                                                         |
| Vercel + external worker  | queued jobs or schedules are needed         | a worker on a long-running host | [Background jobs → Serverless](../guides/background-jobs.md#serverless) |
| A long-running host       | WebSocket, local storage or in-process jobs | choose another setup            | [Deployment overview](overview.md)                                      |

## How it works

| Works                                 | Does not work                                                                                                    |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| HTTP routes, validation, OpenAPI      | in-process jobs and the worker (no process runs between requests)                                                |
| Better Auth sessions, API keys, OAuth | WebSocket (connections close at the function's maximum duration and do not share subscriptions across instances) |
| `await sendMail(...)` over SMTP       | local storage (the filesystem is read-only; `/tmp` is per instance)                                              |
| S3-compatible storage                 | pg-boss schedules, unless a worker runs elsewhere                                                                |
| managed Postgres through a pooled URL | —                                                                                                                |

`src/index.ts` default-exports the app and skips `app.listen()` when Vercel sets `VERCEL`. The deployment uses three files:

| File                          | Role                                                                       |
| ----------------------------- | -------------------------------------------------------------------------- |
| `vercel.json`                 | selects the Bun runtime with `"bunVersion": "1.4.x"`                       |
| `server.ts`                   | the function entry: re-exports the bundled app from `dist/index.js`        |
| `package.json` `vercel-build` | runs `bun run build` so `dist/` exists before Vercel packages the function |

- After-response hooks, push queues and an external pg-boss worker are compared in [Background jobs → Serverless](../guides/background-jobs.md#serverless).
- Recurring work: a Vercel Cron Job can call a protected route of the API; pg-boss schedules need a worker ([Scheduling](../guides/scheduling.md)).

## Configuration

| Variable          | Default                 | Required    | Description                                                       |
| ----------------- | ----------------------- | ----------- | ----------------------------------------------------------------- |
| `DATABASE_URL`    | —                       | yes         | the provider's **pooled** connection string                       |
| `APP_URL`         | `http://localhost:3000` | yes         | the production domain, `https://...`                              |
| `S3_*`            | —                       | for uploads | S3-compatible storage; the local folder does not persist          |
| `JOBS_IN_PROCESS` | `true`                  | no          | ignored on Vercel: the server entry that starts jobs does not run |
| `VERCEL`          | —                       | no          | set by the platform; never set it yourself                        |

Every other variable follows `.env.production.example` and [environment variables](../reference/env-vars.md).

## Setup

**Change**

1. Import the repository in the Vercel dashboard (or `bunx vercel link`).
2. Add the production variables under Project → Settings → Environment Variables.
3. Run the migrations against the production database from your machine or CI, before the first deploy and on every release that adds one:

```bash
DATABASE_URL='<production url>' bun run db:migrate
```

4. Deploy: push to the production branch, or `bunx vercel deploy --prod`.

**Verify**

```bash
curl -s https://<project>.vercel.app/health
```

Expected: `"status":"ok"` with `"database":"ok"`. The build log shows `bun run build`.

**Gotchas**

- Use the provider's pooled URL (Neon, Supabase, Prisma Postgres, ...): every instance opens its own connections. If the pooler rejects prepared statements, pass `prepare: false` to `new SQL()` in `src/infra/db/client.ts`.
- `"bunVersion": "1.x"` currently selects Bun 1.3; keep `1.4.x` to match the Docker image.
- Request and response bodies are limited (4.5 MB by default); upload large files straight to S3 with presigned URLs.

## Why server.ts exists

Vercel packages the function from the entry file, and an earlier version of this project failed there on the `#` import aliases (`package.json#imports`). `bun run build` resolves the aliases into `dist/`, and `server.ts` re-exports that bundle, so the function no longer depends on alias resolution.

If a preview deploy of `src/index.ts` works without the shim, delete `server.ts` and the `vercel-build` script: Vercel then uses `src/index.ts` directly. Do not replace the aliases with relative imports; the rest of the project and the docs rely on them.

## Removing

Delete `vercel.json`, `server.ts` and the `vercel-build` script (`bun pm pkg delete scripts.vercel-build`).

## Troubleshooting

| Symptom                                    | Cause                                                                               | Fix                                                                                          |
| ------------------------------------------ | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `Cannot find module './dist/index.js'`     | the build step did not run                                                          | set the project's Build Command to `bun run vercel-build`                                    |
| `/health` answers 503 or times out         | a direct (unpooled) URL ran out of connections, or the database blocks Vercel's IPs | use the pooled URL; allow connections from anywhere or use the provider's Vercel integration |
| Uploads vanish                             | `S3_BUCKET` is unset, so files went to the read-only disk or `/tmp`                 | configure `S3_*`                                                                             |
| `Invalid environment` in the function logs | a production rule failed                                                            | fix the listed variables in the project settings                                             |

## References

- [Vercel: Elysia](https://vercel.com/docs/frameworks/backend/elysia)
- [Vercel: Bun runtime](https://vercel.com/docs/functions/runtimes/bun)
- [Vercel: function limits](https://vercel.com/docs/functions/limitations)
- [Elysia: deploy to Vercel](https://elysiajs.com/integrations/vercel)
