# Container platforms

Railway, Fly.io, Render and Koyeb build the repository's `Dockerfile` and run it as a managed service with a managed PostgreSQL. Every feature works; uploads need a platform volume or S3. Pick a platform by price and region: plans change often, so check each pricing page.

| Option  | Use when                                               | You change                           | Details             |
| ------- | ------------------------------------------------------ | ------------------------------------ | ------------------- |
| Railway | deploy from GitHub with a database in the same project | service settings, a Postgres service | [Railway](#railway) |
| Fly.io  | regions close to users, config in a file               | `fly.toml`                           | [Fly.io](#flyio)    |
| Render  | a dashboard-driven setup with managed Postgres         | service settings                     | [Render](#render)   |
| Koyeb   | a simple managed container with autoscaling            | service settings                     | [Koyeb](#koyeb)     |

## How it works

Each platform needs the same five settings:

| Setting           | Value                                                               |
| ----------------- | ------------------------------------------------------------------- |
| Build             | the `Dockerfile` at the repository root                             |
| Release command   | `bun dist/infra/db/migrate.js` (runs before the new version starts) |
| Health check path | `/health`                                                           |
| Port              | the platform's `PORT`, or `3000`; the app reads `PORT`              |
| Env               | the values from `.env.production.example`                           |

## Configuration

Set the variables from `.env.production.example` in the platform's dashboard or CLI, as secrets. Use the platform's database URL for `DATABASE_URL`, and `TRUST_PROXY=true`: every platform puts a proxy in front of the container.

## Railway

**Change**

- New project → deploy from the GitHub repository; Railway builds the `Dockerfile`.
- Add a PostgreSQL service and set `DATABASE_URL=${{Postgres.DATABASE_URL}}` on the app service.
- Settings → Deploy: pre-deploy command `bun dist/infra/db/migrate.js`, healthcheck path `/health`.
- Uploads: attach a volume mounted at `/app/storage`, or set `S3_*`.
- Worker: a second service from the same repository with start command `bun dist/worker.js`; set `JOBS_IN_PROCESS=false` on the API service.

**Verify**

```bash
curl -s https://<service>.up.railway.app/health
```

Expected: `"status":"ok"`.

Docs: [Railway: pre-deploy command](https://docs.railway.com/guides/pre-deploy-command), [volumes](https://docs.railway.com/reference/volumes), [pricing](https://railway.com/pricing).

## Fly.io

**Change**

`fly launch` detects the `Dockerfile` and writes `fly.toml`. Then adjust it:

```toml
[deploy]
  release_command = "bun dist/infra/db/migrate.js"

[processes]
  app = "bun dist/index.js"
  worker = "bun dist/worker.js"

[[http_service.checks]]
  path = "/health"
```

- `http_service.internal_port = 3000`, and `processes = ["app"]` under `[http_service]` so only the API gets traffic.
- Database: Fly Managed Postgres or any provider; `fly secrets set DATABASE_URL=... BETTER_AUTH_SECRET=...`.
- Uploads: `fly volumes create storage`, then `[mounts] source = "storage"`, `destination = "/app/storage"`; a volume belongs to one machine, so use S3 with more than one.
- Drop the `worker` process and keep `JOBS_IN_PROCESS=true` to run jobs inside the API.

**Verify**

```bash
fly deploy && curl -s https://<app>.fly.dev/health
```

Docs: [Fly.io: fly.toml reference](https://fly.io/docs/reference/configuration/), [volumes](https://fly.io/docs/volumes/overview/), [pricing](https://fly.io/pricing/).

## Render

**Change**

- New Web Service from the repository, language Docker.
- Settings: pre-deploy command `bun dist/infra/db/migrate.js`, health check path `/health`.
- Database: a Render Postgres instance; use its internal URL for `DATABASE_URL`.
- Uploads: a persistent disk mounted at `/app/storage`, or `S3_*`.
- Worker: a Background Worker service from the same repository with docker command `bun dist/worker.js`; set `JOBS_IN_PROCESS=false` on the web service.

**Verify**

```bash
curl -s https://<service>.onrender.com/health
```

Docs: [Render: deploys and pre-deploy command](https://render.com/docs/deploys), [persistent disks](https://render.com/docs/disks), [pricing](https://render.com/pricing).

## Koyeb

**Change**

- Create a Web Service from the repository with the Dockerfile builder; exposed port `3000`, HTTP health check on `/health`.
- Database: Koyeb's managed Postgres or any provider.
- Migrations: run `bun run db:migrate` from CI with the production `DATABASE_URL` before the deploy.
- Uploads: `S3_*` (instances are replaced on every deploy).
- Worker: a Worker service from the same repository with command `bun dist/worker.js`; set `JOBS_IN_PROCESS=false` on the web service.

**Verify**

```bash
curl -s https://<app>-<org>.koyeb.app/health
```

Docs: [Koyeb: build from Git](https://www.koyeb.com/docs/build-and-deploy/build-from-git), [health checks](https://www.koyeb.com/docs/run-and-scale/health-checks), [pricing](https://www.koyeb.com/pricing).

## Customizing

- Prebuilt images: push the image from CI to a registry and deploy the image instead of building on the platform.
- Background work and scaling options: [Background jobs](../guides/background-jobs.md).

## Troubleshooting

| Symptom                                   | Cause                                                         | Fix                                                      |
| ----------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------- |
| The deploy fails its health check         | the app listens on a different port than the platform expects | set the platform port to `3000`, or let it inject `PORT` |
| Uploads disappear after a deploy          | no volume; the container filesystem is replaced               | attach a volume at `/app/storage`, or use S3             |
| Every client shares one rate-limit bucket | `TRUST_PROXY=false` behind the platform proxy                 | set `TRUST_PROXY=true`                                   |
| Jobs never run                            | `JOBS_IN_PROCESS=false` and no worker service                 | add the worker service, or set `JOBS_IN_PROCESS=true`    |

## References

- [Deployment overview](overview.md)
- [Bun: containerize with Docker](https://bun.com/guides/ecosystem/docker)
