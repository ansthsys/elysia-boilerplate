# Database backups

PostgreSQL data lives in a named Docker volume, so it survives restarts, rebuilds and image updates. A volume is not a backup: this page covers dumps, restores, restore drills and Postgres major upgrades for Docker deployments, and what to rely on with a managed database.

| Option                    | Use when                                    | You change                  | Details                                 |
| ------------------------- | ------------------------------------------- | --------------------------- | --------------------------------------- |
| Named volume (default)    | always, with Docker Compose                 | nothing                     | [How it works](#how-it-works)           |
| Nightly `pg_dump`         | self-hosted Postgres in Docker              | a cron job or systemd timer | [Backups](#backups)                     |
| Provider backups and PITR | managed Postgres (Neon, Supabase, RDS, ...) | provider settings           | [Managed databases](#managed-databases) |

## How it works

`docker-compose.yml` mounts `postgres_data:/var/lib/postgresql/data`. `compose.prod.yml` uses the same pattern ([Docker Compose on a VPS](docker-compose-vps.md)); there the user and database come from `POSTGRES_USER` and `POSTGRES_DB`.

| Command                                    | Data                              |
| ------------------------------------------ | --------------------------------- |
| `docker compose down` / `up -d`            | kept                              |
| `docker compose up -d --build`             | kept                              |
| pulling a new app image                    | kept                              |
| `docker compose down -v`                   | **deleted** (removes the volumes) |
| `docker volume rm <project>_postgres_data` | **deleted**                       |

## Configuration

No environment variables. The commands below use the compose service `postgres`, user `postgres` and database `app`; adjust them to your setup.

## Backups

**Change**

```bash
docker compose exec -T postgres pg_dump -U postgres -Fc app > backup-$(date +%F).dump
```

`-Fc` writes the custom format, which `pg_restore` can restore selectively. `-T` disables the TTY so the binary output is not corrupted.

Nightly with cron (`crontab -e` on the host; illustrative production command):

```cron
0 3 * * * cd /srv/app && docker compose exec -T postgres pg_dump -U postgres -Fc app > /var/backups/app/app-$(date +\%F).dump && find /var/backups/app -name '*.dump' -mtime +14 -delete
```

Copy dumps off the server (illustrative production commands):

```bash
aws s3 cp /var/backups/app/app-$(date +%F).dump s3://my-backups/app/
rclone copy /var/backups/app remote:app-backups
```

**Verify**

```bash
ls -l backup-*.dump
docker compose exec -T postgres pg_restore --list < backup-$(date +%F).dump | head
```

**Gotchas**

- A dump on the same disk as the database is lost with the disk. Keep an off-site copy.
- Dumps contain user data and password hashes: store them encrypted and restrict access.

## Restore

**Change**

```bash
docker compose exec -T postgres pg_restore -U postgres --clean --if-exists -d app < backup-2026-01-01.dump
```

`--clean --if-exists` drops existing objects before recreating them. Stop the app first so no request writes during the restore.

**Restore drill** (monthly):

- [ ] Restore the latest dump into a scratch database: `docker compose exec -T postgres createdb -U postgres app_restore`, then `docker compose exec -T postgres pg_restore -U postgres -d app_restore < backup.dump`.
- [ ] Compare row counts of the main tables with production.
- [ ] Point a local app at it (`DATABASE_URL=.../app_restore`) and check `/health` and a few reads.
- [ ] Drop the scratch database and record the date and duration.

**Verify**

```bash
docker compose exec postgres psql -U postgres -d app -c '\dt'
```

## Upgrading the Postgres major version

A new major version cannot read the old data directory. Dump and restore:

1. Stop the app and take a dump (see [Backups](#backups)).
2. `docker compose down`.
3. Change the image (for example `postgres:17-alpine` → `postgres:18-alpine`) and the volume name (`postgres_data` → `postgres18_data`), so the old data stays untouched.
4. `docker compose up -d postgres`, then restore the dump.
5. Run `bun dist/infra/db/migrate.js`, start the app, check `/health`.
6. Remove the old volume only after the new one has run in production for a while.

## Managed databases

Rely on the provider's automated backups and point-in-time recovery (PITR), and check the retention period on your plan. Still run the restore drill: restore a backup or branch into a new database and point a staging app at it.

| Provider | Backups                                                                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Neon     | [branches and point-in-time restore](https://neon.com/docs/introduction/branch-restore)                                         |
| Supabase | [daily backups and PITR](https://supabase.com/docs/guides/platform/backups)                                                     |
| AWS RDS  | [automated backups and snapshots](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.html) |
| Railway  | [volume backups](https://docs.railway.com/reference/backups)                                                                    |

## Troubleshooting

| Symptom                                                               | Cause                                                        | Fix                                                           |
| --------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------- |
| `pg_restore: error: input file does not appear to be a valid archive` | The dump was written with a TTY (no `-T`) or in plain format | Dump again with `exec -T` and `-Fc`                           |
| Data is gone after a redeploy                                         | `docker compose down -v`, or the volume name changed         | Restore the last dump; never use `-v` in production           |
| Postgres fails to start after an image change                         | Data directory from an older major version                   | Go back to the old image, then follow the major upgrade steps |

## References

- [pg_dump](https://www.postgresql.org/docs/current/app-pgdump.html)
- [pg_restore](https://www.postgresql.org/docs/current/app-pgrestore.html)
- [Docker volumes](https://docs.docker.com/engine/storage/volumes/)
- [postgres image: data persistence](https://hub.docker.com/_/postgres)
