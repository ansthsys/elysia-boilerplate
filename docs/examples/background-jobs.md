# Background jobs example

Three jobs on pg-boss show the common cases: a queued email with retries, an event-driven job (welcome email on sign-up) and a schedule (weekday digest). The design and options are in the [background jobs guide](../guides/background-jobs.md); this page lists what is included and how to remove it.

| Job            | Trigger                                       | Does                                       | File                       |
| -------------- | --------------------------------------------- | ------------------------------------------ | -------------------------- |
| `send-mail`    | `queueMail(to, message)`                      | sends the email, 5 retries with backoff    | `src/jobs/send-mail.ts`    |
| welcome        | Better Auth `databaseHooks.user.create.after` | queues `Welcome to <app>` for the new user | `src/jobs/welcome.ts`      |
| `posts-digest` | schedule `0 8 * * 1-5` UTC (when enabled)     | emails admins the posts pending review     | `src/jobs/posts-digest.ts` |

## How it works

The server starts pg-boss after it listens and runs the workers when `JOBS_IN_PROCESS=true`; `bun run worker` runs them in a separate process. Both stop pg-boss gracefully on `SIGTERM`.

## Configuration

| Variable               | Default | Description                             |
| ---------------------- | ------- | --------------------------------------- |
| `JOBS_IN_PROCESS`      | `true`  | workers and schedules run in the server |
| `POSTS_DIGEST_ENABLED` | `false` | enables the weekday digest              |

## Running

**Change**

```bash
bun dev                                   # logs "job workers started"
JOBS_IN_PROCESS=false bun dev & bun run worker   # API and worker separately
```

**Verify**

Sign up a user (`POST /api/auth/sign-up/email`); within a few seconds `Welcome to Elysia Boilerplate` appears in Mailpit (`http://localhost:8025`).

**Gotchas**

- The welcome hook logs `welcome email not queued` instead of failing sign-up when pg-boss is not running in that process (tests, `db:seed`).

## Endpoints

None: the jobs start from sign-up (welcome email), from `queueMail()` calls and from the schedule.

## Removing

Follow [Remove an example → Background jobs](../recipes/remove-an-example.md#background-jobs). It also removes the `databaseHooks` line in `src/infra/auth/index.ts` and the `startJobs` / `stopJobs` lines in `src/index.ts`.

## References

- [Background jobs guide](../guides/background-jobs.md)
- [Scheduling](../guides/scheduling.md)
- [New job](../recipes/new-job.md)
