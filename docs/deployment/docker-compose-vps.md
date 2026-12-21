# Docker Compose on a VPS

One Linux server runs the API, PostgreSQL and a one-shot migration with `compose.prod.yml`, and Caddy terminates TLS in front of it. This is the default production setup: every feature works, and the data lives in named volumes on the server.

| Option                   | Use when                                 | You change                                    | Details                           |
| ------------------------ | ---------------------------------------- | --------------------------------------------- | --------------------------------- |
| API with in-process jobs | one server, moderate load (default)      | `.env.production`                             | [Deploy](#deploy)                 |
| TLS with Caddy           | the server faces the internet            | a `Caddyfile` and a `caddy` service           | [TLS with Caddy](#tls-with-caddy) |
| Separate worker          | jobs must not slow the API               | `JOBS_IN_PROCESS=false` + `--profile worker`  | [Customizing](#customizing)       |
| Managed database         | you do not want to run Postgres yourself | `DATABASE_URL`; remove the `postgres` service | [Customizing](#customizing)       |

## How it works

| Service    | Runs                                                       | Data                             |
| ---------- | ---------------------------------------------------------- | -------------------------------- |
| `postgres` | PostgreSQL 17                                              | `postgres_data` volume           |
| `migrate`  | `bun dist/infra/db/migrate.js`, then exits                 | —                                |
| `api`      | `bun dist/index.js` on port 3000, after `migrate` succeeds | `storage_data` at `/app/storage` |
| `worker`   | `bun dist/worker.js` (profile `worker`, off by default)    | —                                |

`postgres` reads `POSTGRES_*` from the compose command's `--env-file`; the app containers read the whole file through `env_file`.

## Configuration

| Variable            | Default | Required | Description                                                              |
| ------------------- | ------- | -------- | ------------------------------------------------------------------------ |
| `POSTGRES_PASSWORD` | —       | yes      | password of the `postgres` service; compose refuses to start without it  |
| `POSTGRES_USER`     | `app`   | no       | database user                                                            |
| `POSTGRES_DB`       | `app`   | no       | database name                                                            |
| `API_PORT`          | `3000`  | no       | host port of the API; `127.0.0.1:3000` keeps it off the public interface |

The app variables are in [environment variables](../reference/env-vars.md). `DATABASE_URL` repeats the password literally, because Bun does not expand `${...}` inside it.

## Deploy

**Change**

Server prep (Debian or Ubuntu, as root): install Docker Engine with its [official guide](https://docs.docker.com/engine/install/), open ports 80 and 443, and point the domain's DNS at the server.

```bash
git clone <your-repo-url> /srv/app && cd /srv/app
cp .env.production.example .env.production   # fill every placeholder
chmod 600 .env.production
export COMPOSE_FILE=compose.prod.yml COMPOSE_ENV_FILES=.env.production
docker compose up -d --build
```

The two exported variables replace `-f compose.prod.yml --env-file .env.production` on every later command in that shell; add them to the deploy user's shell profile.

**Verify**

```bash
docker compose ps
curl -s http://localhost:3000/health
```

Expected: `migrate` exited with code 0, `api` is `healthy`, and `{"data":{"status":"ok",...,"checks":{"database":"ok"}}}`.

**Gotchas**

- `docker compose down -v` deletes the `postgres_data` and `storage_data` volumes, and with them every row and upload. Use `down` without `-v`.
- Without TLS, auth cookies are refused by browsers because `APP_URL` is `https://`.
- To rehearse the stack on a development machine, add `export COMPOSE_PROJECT_NAME=vps` next to the other two variables. Without it the stack shares the project name and the `postgres_data` volume with the development compose file, so `migrate` fails with `password authentication failed` and the development database container is recreated. Remove the rehearsal with `docker compose down -v` in that shell.

## TLS with Caddy

**Change**

`Caddyfile` next to `compose.prod.yml` (Caddy gets and renews the certificate):

```caddy
api.your-domain.com {
	reverse_proxy api:3000
}
```

Add a service and a volume to `compose.prod.yml`, set `API_PORT=127.0.0.1:3000` and `TRUST_PROXY=true`:

```yaml
caddy:
  image: caddy:2-alpine
  restart: unless-stopped
  ports: ["80:80", "443:443"]
  volumes:
    - ./Caddyfile:/etc/caddy/Caddyfile:ro
    - caddy_data:/data
  depends_on: [api]
```

Add `caddy_data:` under the top-level `volumes:`.

**Verify**

```bash
curl -sI https://api.your-domain.com/health
```

Expected: `HTTP/2 200` and a `strict-transport-security` header.

**Gotchas**

- Certificates live in `caddy_data`; deleting it hits the issuer's rate limits on the next start.
- `TRUST_PROXY=true` is only safe when port 3000 is not reachable from outside, hence `127.0.0.1:3000`.

## Updates

**Change**

```bash
cd /srv/app && git pull
docker compose up -d --build
```

Compose rebuilds the image, runs `migrate` again (it applies only new migrations), then recreates `api`.

**Verify**

```bash
docker compose logs migrate api --since 5m
```

Expected: `migrations applied`, then `server listening`.

## Backups and logs

- Backups: [Database backups](database-backups.md); the service is `postgres` and the user is `POSTGRES_USER`.
- Logs: `docker compose logs -f api`. The API writes JSON to stdout; Docker's default `json-file` driver keeps it, so set `max-size` in `/etc/docker/daemon.json` or ship it ([Logging → Shipping logs](../guides/logging.md#shipping-logs)).

## Customizing

| Change                 | How                                                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Separate worker        | set `JOBS_IN_PROCESS=false`, then `docker compose --profile worker up -d` ([Background jobs → Separate worker](../guides/background-jobs.md#separate-worker)) |
| Managed Postgres       | remove the `postgres` service and the `depends_on` on it; set `DATABASE_URL` to the provider URL                                                              |
| S3 instead of a volume | set `S3_*` and remove the `storage_data` volume                                                                                                               |
| Nginx instead of Caddy | `proxy_pass http://127.0.0.1:3000;` and a certificate from certbot                                                                                            |
| Prebuilt image         | push the image from CI and replace `build: .` with `image: <registry>/<name>:<tag>`                                                                           |

## Troubleshooting

| Symptom                                          | Cause                                                                                           | Fix                                                                            |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `required variable POSTGRES_PASSWORD is missing` | compose ran without `--env-file .env.production`                                                | export `COMPOSE_ENV_FILES=.env.production` or pass the flag                    |
| `password authentication failed for user "app"`  | `DATABASE_URL` and `POSTGRES_PASSWORD` differ, or the volume was created with an older password | fix the URL; the password of an existing volume changes only with `ALTER USER` |
| `api` never starts                               | `migrate` failed                                                                                | `docker compose logs migrate`                                                  |
| Uploads fail with `EACCES`                       | a bind mount replaced the volume                                                                | keep the named volume, or `chown 1000:1000` the host folder                    |

## References

- [Docker Compose: env files and interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)
- [Caddy: reverse proxy quick start](https://caddyserver.com/docs/quick-starts/reverse-proxy)
- [Bun: containerize with Docker](https://bun.com/guides/ecosystem/docker)
