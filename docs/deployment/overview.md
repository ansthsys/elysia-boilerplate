# Deployment overview

The app is a long-running Bun server with PostgreSQL, so it fits any host that runs a container or a process. This page compares the four supported setups, lists what each one cannot do, and ends with the production checklist every setup shares.

| Option             | Use when                                            | You change                                        | Persistent data                  | Features unavailable                                            | Details                                          |
| ------------------ | --------------------------------------------------- | ------------------------------------------------- | -------------------------------- | --------------------------------------------------------------- | ------------------------------------------------ |
| Docker Compose VPS | one server you control; the default                 | `.env.production`, a domain, a TLS proxy          | named volumes on the server      | none                                                            | [Docker Compose on a VPS](docker-compose-vps.md) |
| Container platform | managed containers (Railway, Fly.io, Render, Koyeb) | platform env, release command, health check path  | managed Postgres; a volume or S3 | none (local storage needs a volume)                             | [Container platforms](container-platforms.md)    |
| Vercel             | the API is request/response only                    | `vercel.json`, project env, a pooled database URL | managed Postgres and S3          | in-process jobs and worker, WebSocket, local storage, schedules | [Vercel](vercel.md)                              |
| Bun + systemd      | a bare VM without Docker                            | a systemd unit, an env file, a reverse proxy      | the VM disk and your Postgres    | none                                                            | [Bun with systemd](bun-systemd.md)               |

## How it works

Every setup runs the same three steps from the same build:

| Step    | Command                               | When                                                   |
| ------- | ------------------------------------- | ------------------------------------------------------ |
| Build   | `bun run build` (or the Docker image) | once per release                                       |
| Migrate | `bun dist/infra/db/migrate.js`        | once per release, before the new version takes traffic |
| Serve   | `bun dist/index.js`                   | one or more instances                                  |

The Docker image builds `dist/` and ships `drizzle/` (the migrations), so the same image serves the API and runs the migrations.

## Configuration

Start from `.env.production.example`; every variable is described in [environment variables](../reference/env-vars.md). With `NODE_ENV=production` the app refuses to start when a rule fails:

| Rule                                                         | Reason                                      |
| ------------------------------------------------------------ | ------------------------------------------- |
| `APP_URL` must be `https://`                                 | auth cookies and links use it               |
| `BETTER_AUTH_SECRET` at least 32 characters, not the example | sessions are signed with it                 |
| `MAIL_FROM` on a domain you own when `SMTP_HOST` is set      | placeholder domains are rejected by inboxes |
| `CORS_ORIGINS` lists explicit origins                        | `*` is not allowed with credentials         |

## Production checklist

- [ ] `.env.production` filled; secrets stored in the platform's secret store or a file readable only by the app user.
- [ ] Migrations run as a release step ([below](#migrations-as-a-release-step)).
- [ ] The platform health check points at `GET /health`.
- [ ] TLS terminates at a proxy or the platform; `APP_URL` is the public `https://` URL.
- [ ] `TRUST_PROXY=true` behind that proxy, and only there ([Security → Rate limiting](../guides/security.md#rate-limiting)).
- [ ] Database backups scheduled and a restore tried once ([Database backups](database-backups.md)).
- [ ] Logs collected from stdout ([Logging → Shipping logs](../guides/logging.md#shipping-logs)).
- [ ] `OPENAPI_ENABLED` decided: off by default in production ([OpenAPI → Production](../guides/openapi.md#production)).
- [ ] A rotation plan for `BETTER_AUTH_SECRET`, SMTP and S3 credentials. Rotating the auth secret signs every user out.

## Migrations as a release step

Run migrations once per release, before new instances start, and never from every instance at boot:

- several instances migrating at once race each other;
- a failed migration should stop the release, not crash-loop the API.

**Change**

```bash
bun dist/infra/db/migrate.js        # or: bun run db:migrate from a checkout
```

`compose.prod.yml` does this with a one-shot `migrate` service that the `api` service waits for. Platforms call it a release command or pre-deploy command.

**Verify**

```bash
docker compose --env-file .env.production -f compose.prod.yml logs migrate
```

Expected: `migrations applied`, then the container exits with code 0.

**Gotchas**

- Write migrations that the previous version can still run against (add columns before using them, drop them a release later). That is what makes rolling releases safe.
- `drizzle-kit push` is for prototypes; production uses the generated files in `drizzle/`.

## Health checks

`GET /health` answers `200` with `{ "data": { "status": "ok", ... } }`, or `503` with `"status": "degraded"` when the database query fails. Point load balancers and platform checks at it. The Docker image also declares a `HEALTHCHECK` on the same path.

## Zero-downtime releases

- On `SIGTERM` the server stops accepting connections, finishes in-flight requests, stops background work and closes the database pool, then exits.
- Rolling platforms (Fly.io, Render, Railway, Koyeb) start the new instance, wait for the health check, then stop the old one.
- With Docker Compose on one server, `up -d --build` recreates the `api` container, so expect a few seconds of downtime. Run two replicas behind the proxy if that matters.

## Customizing

Kubernetes is not covered: the same image, a `Job` for migrations, a `Deployment` with a readiness probe on `/health` and a `Secret` for the env make the equivalent setup.

## Excluded

| Runtime                           | Reason                                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Cloudflare Workers, edge runtimes | Bun APIs used by the core (`Bun.SQL`, `S3Client`, `RedisClient`, `Bun.file`, the filesystem) are unavailable |
| Node.js adapter                   | the boilerplate uses Bun APIs throughout; porting means replacing the database, storage and cache clients    |

## Troubleshooting

| Symptom                                      | Cause                                                    | Fix                                                            |
| -------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------------- |
| The app exits with `Invalid environment`     | a production rule failed                                 | read the listed variables; see [Configuration](#configuration) |
| `/health` answers 503                        | the database is unreachable or `DATABASE_URL` is wrong   | check the URL, the network and the database logs               |
| Every request is rate limited behind a proxy | `TRUST_PROXY=false`, so all clients share the proxy's IP | set `TRUST_PROXY=true`                                         |
| `relation "..." does not exist`              | migrations did not run for this release                  | run the migrate step                                           |

## References

- [Bun: containerize with Docker](https://bun.com/guides/ecosystem/docker)
- [Drizzle: migrations](https://orm.drizzle.team/docs/migrations)
- [Elysia: deploy to production](https://elysiajs.com/patterns/deploy)
