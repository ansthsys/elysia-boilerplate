# Bun with systemd

A bare Linux VM runs the built app with Bun under systemd, behind a reverse proxy, with PostgreSQL installed on the VM or managed elsewhere. Use it when Docker is not available or not wanted; every feature works.

| Option         | Use when                   | You change                             | Details                         |
| -------------- | -------------------------- | -------------------------------------- | ------------------------------- |
| API service    | always                     | a systemd unit and `.env.production`   | [Service](#service)             |
| Worker service | jobs must not slow the API | a second unit, `JOBS_IN_PROCESS=false` | [Customizing](#customizing)     |
| Reverse proxy  | the VM faces the internet  | Caddy or Nginx                         | [Reverse proxy](#reverse-proxy) |

## How it works

| Piece          | Where                                                                                |
| -------------- | ------------------------------------------------------------------------------------ |
| Code and build | `/srv/app`, built with `bun run build`                                               |
| Environment    | `/srv/app/.env.production`; Bun loads it because the unit sets `NODE_ENV=production` |
| Process        | `bun dist/index.js`, restarted by systemd                                            |
| Logs           | stdout, collected by journald                                                        |
| Uploads        | `/srv/app/storage`, or S3                                                            |

## Configuration

Copy `.env.production.example` to `/srv/app/.env.production`, set `DATABASE_URL` to your PostgreSQL (`@localhost:5432` for a local install), `TRUST_PROXY=true`, and `chmod 600` the file. The `POSTGRES_*` variables are only used by the Compose setup.

## Service

**Change**

Install Bun for a dedicated user, then build:

```bash
useradd --system --create-home app
sudo -iu app bash -c 'curl -fsSL https://bun.com/install | bash'
cd /srv/app && bun install --frozen-lockfile && bun run build
NODE_ENV=production bun dist/infra/db/migrate.js
```

Install Bun the same way for root, or replace `bun` with `/home/app/.bun/bin/bun`. `/etc/systemd/system/app.service`:

```ini
[Service]
User=app
WorkingDirectory=/srv/app
Environment=NODE_ENV=production
ExecStart=/home/app/.bun/bin/bun dist/index.js
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
systemctl daemon-reload && systemctl enable --now app
```

**Verify**

```bash
systemctl status app && curl -s http://127.0.0.1:3000/health
```

Expected: `active (running)` and `"status":"ok"`.

**Gotchas**

- `HOST=127.0.0.1` keeps the API off the public interface when the proxy runs on the same VM.
- `systemctl stop` sends `SIGTERM`; the app finishes in-flight requests before it exits.

## Releases

**Change**

```bash
cd /srv/app && git pull && bun install --frozen-lockfile && bun run build
NODE_ENV=production bun dist/infra/db/migrate.js && systemctl restart app
```

**Verify**

```bash
journalctl -u app --since "5 min ago" | grep -E 'migrations applied|server listening'
```

## Reverse proxy

**Change**

Caddy (`/etc/caddy/Caddyfile`) gets and renews the certificate:

```caddy
api.your-domain.com {
	reverse_proxy 127.0.0.1:3000
}
```

With Nginx, use `proxy_pass http://127.0.0.1:3000;` with `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` and a certbot certificate.

**Verify**

```bash
curl -sI https://api.your-domain.com/health
```

## Logs

`journalctl -u app -f` follows the JSON logs; `-o cat` prints only the message lines. Set `SystemMaxUse=` in `/etc/systemd/journald.conf` to bound disk use, or forward journald to a log backend ([Logging → Shipping logs](../guides/logging.md#shipping-logs)).

## Customizing

| Change         | How                                                                                                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Worker service | copy the unit to `app-worker.service` with `ExecStart=... dist/worker.js`; set `JOBS_IN_PROCESS=false` ([Background jobs → Separate worker](../guides/background-jobs.md#separate-worker)) |
| Backups        | `pg_dump` from a systemd timer or cron; see [Database backups](database-backups.md)                                                                                                        |

## Troubleshooting

| Symptom                                         | Cause                                       | Fix                                                                              |
| ----------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------- |
| `Invalid environment: DATABASE_URL is required` | Bun did not load `.env.production`          | the unit needs `Environment=NODE_ENV=production` and `WorkingDirectory=/srv/app` |
| `status=203/EXEC`                               | wrong path to `bun` in `ExecStart`          | use the absolute path from `sudo -iu app which bun`                              |
| `EACCES` on uploads                             | `storage/` is not owned by the service user | `chown -R app:app /srv/app/storage`                                              |

## References

- [Bun: install](https://bun.com/docs/installation)
- [systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html)
- [Caddy: reverse proxy quick start](https://caddyserver.com/docs/quick-starts/reverse-proxy)
