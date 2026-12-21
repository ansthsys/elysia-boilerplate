# Scheduling

Recurring work (digests, cleanup, reports) runs on a cron expression. The included pattern is a pg-boss schedule, which fires once per tick across every replica. The schedule code is part of the background jobs example.

| Option                            | Use when                                            | You change                          | Details                                 |
| --------------------------------- | --------------------------------------------------- | ----------------------------------- | --------------------------------------- |
| pg-boss schedule (included)       | any number of replicas; the job needs retries       | `boss.schedule(...)` in `src/jobs`  | [pg-boss schedules](#pg-boss-schedules) |
| `@elysia/cron`                    | exactly one long-running instance                   | `src/index.ts`                      | [`@elysia/cron`](#elysiacron)           |
| Platform cron calling an endpoint | serverless, or the schedule belongs to the platform | a protected route + platform config | [Platform cron](#platform-cron)         |

## How it works

`schedulePostsDigest()` in `src/jobs/posts-digest.ts` runs when the workers start. With `POSTS_DIGEST_ENABLED=true` it calls `boss.schedule('posts-digest', '0 8 * * 1-5', null, { tz: 'UTC' })`; otherwise it removes the schedule. pg-boss stores the schedule in `pgboss.schedule` and creates one job per tick, so every replica can run workers without sending the digest twice.

## Configuration

| Variable               | Default | Description                                                  |
| ---------------------- | ------- | ------------------------------------------------------------ |
| `POSTS_DIGEST_ENABLED` | `false` | weekdays at 08:00 UTC, email admins the posts pending review |

## pg-boss schedules

**Change**

```bash
POSTS_DIGEST_ENABLED=true
```

Add another schedule next to it: create the queue and its worker, then `await boss.schedule('cleanup', '0 3 * * *', null, { tz: 'Europe/Berlin' })`.

| Cron field order | minute hour day-of-month month day-of-week |
| ---------------- | ------------------------------------------ |
| `0 8 * * 1-5`    | 08:00 on Monday to Friday                  |
| `*/15 * * * *`   | every 15 minutes                           |
| `0 3 1 * *`      | 03:00 on the first day of each month       |

`tz` takes an IANA time zone; without it, schedules use UTC.

**Verify**

```bash
docker compose exec postgres psql -U postgres -d app -c 'select name, cron, timezone from pgboss.schedule'
```

**Gotchas**

- Turning the variable off removes the schedule the next time workers start.
- Changing the cron expression updates the stored schedule on the next start.

## `@elysia/cron`

In-process cron runs on **every** replica: three instances send three digests. Use it only with a single instance.

```ts
import { cron } from '@elysia/cron'

// src/index.ts, inside `if (import.meta.main && !env.VERCEL)`, never in app.ts
const timers = new Elysia().use(cron({ name: 'cleanup', pattern: '0 3 * * *', run: () => cleanup() }))
// on shutdown: timers.store.cron.cleanup.stop()
```

The timer starts at `.use()`, so registering it in `app.ts` would start it in tests and on import.

## Platform cron

Let the platform (Vercel Cron, GitHub Actions, system cron) call a protected endpoint:

```ts
.post('/internal/cron/digest', async ({ headers }) => {
	if (headers.authorization !== `Bearer ${env.CRON_SECRET}`) throw new UnauthorizedError()
	await runPostsDigest()
	return ok({ done: true })
}, { detail: { hide: true }, response: errorResponses(401) })
```

Add `CRON_SECRET` to `src/config/env.ts` and the platform's configuration.

## Troubleshooting

| Symptom                        | Cause                                                                          | Fix                                          |
| ------------------------------ | ------------------------------------------------------------------------------ | -------------------------------------------- |
| The digest never arrives       | `POSTS_DIGEST_ENABLED=false`, no workers running, or no pending posts / admins | Check the variable, the worker, and the data |
| It arrives at the wrong hour   | The schedule is in UTC                                                         | Pass `tz` with your time zone                |
| Duplicates with `@elysia/cron` | Several replicas                                                               | Use a pg-boss schedule                       |

## References

- [pg-boss: scheduling](https://github.com/timgit/pg-boss/blob/master/docs/README.md)
- [@elysia/cron](https://elysiajs.com/plugins/cron)
- [crontab.guru](https://crontab.guru)
