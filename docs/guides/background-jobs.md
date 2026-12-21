# Background jobs

Work that should not block a request (queued email, digests, reports, cleanup) runs on [pg-boss](https://github.com/timgit/pg-boss), a PostgreSQL-backed queue with retries, backoff and cron schedules. It needs no new infrastructure because the app already has PostgreSQL. The jobs code is an example: keep it, or remove it with the [removal recipe](../recipes/remove-an-example.md#background-jobs).

| Option                   | Use when                                             | You change                                 | Details                                                           |
| ------------------------ | ---------------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------- |
| Inline `await` (default) | the work is fast and the user waits for it anyway    | nothing                                    | [Sending mail in the background](#sending-mail-in-the-background) |
| pg-boss in-process       | one container; small or free-tier hosting            | `JOBS_IN_PROCESS=true` (default)           | [How it works](#how-it-works)                                     |
| pg-boss separate worker  | jobs must scale or must not slow the API             | `JOBS_IN_PROCESS=false` + `bun run worker` | [Separate worker](#separate-worker)                               |
| Serverless               | the API runs on Vercel, Netlify, Lambda or Cloud Run | see the section                            | [Serverless](#serverless)                                         |

## How it works

```mermaid
flowchart LR
  R[request or service] -->|boss.send| T[(pgboss.job)]
  T -->|poll / notify| W[worker: boss.work]
  W -->|ok| C[completed]
  W -->|throws| X{retries left?}
  X -- yes --> T
  X -- no --> F["failed (or deadLetter queue)"]
```

| File                       | Role                                                                          |
| -------------------------- | ----------------------------------------------------------------------------- |
| `src/infra/boss.ts`        | `boss = new PgBoss({ db: fromBunSql(client) })`, sharing the app's connection |
| `src/jobs/index.ts`        | `startJobs({ runWorkers })`, `stopJobs()`                                     |
| `src/jobs/send-mail.ts`    | `send-mail` queue and `queueMail()`                                           |
| `src/jobs/welcome.ts`      | queues a welcome email when a user signs up (Better Auth database hook)       |
| `src/jobs/posts-digest.ts` | weekday digest of posts pending review (scheduled)                            |
| `src/worker.ts`            | standalone worker entry, no HTTP server                                       |

The server calls `startJobs({ runWorkers: env.JOBS_IN_PROCESS })` after it starts listening and `stopJobs()` on shutdown. `boss.start()` creates or migrates the `pgboss` schema; importing the files starts nothing. A job whose handler throws is retried with backoff until its `retryLimit`.

## Configuration

| Variable               | Default | Required | Description                                                           |
| ---------------------- | ------- | -------- | --------------------------------------------------------------------- |
| `JOBS_IN_PROCESS`      | `true`  | no       | the server runs workers and schedules; `false` with a separate worker |
| `POSTS_DIGEST_ENABLED` | `false` | no       | enables the weekday digest schedule ([Scheduling](scheduling.md))     |

## Sending mail in the background

| Function                             | Sends                   | Failure                      | Use for                                             |
| ------------------------------------ | ----------------------- | ---------------------------- | --------------------------------------------------- |
| `sendMail(to, message)`              | now, inside the request | the request fails            | verification, password reset: the user waits for it |
| `queueMail(to, message, requestId?)` | later, in a worker      | retried 5 times with backoff | welcome mail, notifications, bulk mail              |

Pass `requestIdOf(request)` from the controller when queueing on behalf of a request, so the worker's `job completed` log carries the same `requestId` (see [Logging](logging.md#correlation)).

The welcome hook never blocks sign-up: if the queue is unavailable (pg-boss not started in that process, for example during `bun run db:seed`), it logs `welcome email not queued` and the sign-up still succeeds.

**Transactional enqueue**: the job exists only if the transaction commits:

```ts
import { fromDrizzle } from 'pg-boss'
import { sql } from 'drizzle-orm'

await db.transaction(async (tx) => {
	const [post] = await tx.insert(posts).values(input).returning()
	await boss.send('post-created', { id: post?.id }, { db: fromDrizzle(tx, sql) })
})
```

## Throughput

By default a worker fetches one job per poll (`pollingIntervalSeconds`, 2 s), so a burst of N jobs takes about 2·N seconds. The `send-mail` worker sets two options from [pg-boss workers](https://pgboss.io/api/workers):

| Option                     | Effect                                                           |
| -------------------------- | ---------------------------------------------------------------- |
| `localConcurrency: 4`      | four workers in each process, each handling one job at a time    |
| `burstWhenBatchFull: true` | after a full fetch, fetch again at once until the queue is empty |

Measured with 10 queued jobs: 20 s with the defaults, 2.2 s with both options.

**Change**

Set the same options on any queue that receives bursts:

```ts
await boss.work(EXPORT_REPORT, { pollingIntervalSeconds, localConcurrency: 4, burstWhenBatchFull: true }, handler)
```

**Gotchas**

- Keep `batchSize` at 1 for side effects such as email: the handler receives a batch as one unit, so one failing job retries the whole batch and repeats the jobs that already succeeded.
- `localConcurrency` is per process; with several workers the total is multiplied. Keep it within what the mail provider or API accepts.
- `burstWhenReadyExceeds` reads queue counts from a stats cache refreshed every 60 s, so it does not react to short bursts.

## Separate worker

**Change**

```bash
JOBS_IN_PROCESS=false bun run start   # API only
bun run worker                        # workers and schedules
```

In Docker, run the same image twice: `bun dist/index.js` with `JOBS_IN_PROCESS=false`, and `bun dist/worker.js`.

**Verify**

```bash
bun run worker
```

Expected: `job workers started` and `worker started`; sign up a user and the welcome email appears in Mailpit.

**Gotchas**

- With `JOBS_IN_PROCESS=false` and no worker running, jobs pile up in `pgboss.job` and nothing is sent.
- Several replicas with `JOBS_IN_PROCESS=true` all work the queues; pg-boss hands each job to one worker only.

## Serverless

Background work after the response is not reliable on most serverless platforms. Honest options:

1. **Keep `await`.** Works everywhere; the request takes longer.
2. **The platform's after-response hook.**
   - Vercel, with `@vercel/functions`: `waitUntil(sendMail(to, message))`, then return the response.
   - Netlify: `context.waitUntil(promise)` in the function handler.
   - AWS Lambda and Cloud Run (without always-on CPU) have no reliable equivalent: the instance can freeze right after the response.
3. **Enqueue with pg-boss from the function** (`boss.send` only writes a row) and run `bun run worker` on any long-running host.
4. **An HTTP-push queue service** (QStash, Google Cloud Tasks, SQS with a consumer) that calls a signed endpoint of your API. A pattern, not included.

## Monitoring

- Queue counts: `await boss.getQueue('send-mail')` returns `queuedCount`, `activeCount`, `deferredCount`, ...
- Tables in the `pgboss` schema: `job` (jobs and their `state`), `queue`, `schedule`.
- Failed jobs keep their error in `pgboss.job.output`; set `deadLetter` on a queue to move them to another queue.

## Removing

Follow [Remove an example → Background jobs](../recipes/remove-an-example.md#background-jobs).

## Troubleshooting

| Symptom                                  | Cause                                                        | Fix                                                                         |
| ---------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Jobs are queued but never run            | `JOBS_IN_PROCESS=false` and no worker                        | Start `bun run worker`, or set `JOBS_IN_PROCESS=true`                       |
| `welcome email not queued` in the logs   | pg-boss was not started in that process (seed, scripts)      | Expected outside the server and worker                                      |
| `relation "pgboss.queue" does not exist` | `boss.send` before any process ran `boss.start()`            | Start the server or worker once against that database                       |
| A schedule fires twice                   | Two schedules with different keys, or cron set in two places | `await boss.getSchedules()`; remove the duplicate                           |
| A burst of jobs runs one every 2 s       | The queue uses the default worker options                    | Set `localConcurrency` and `burstWhenBatchFull` ([Throughput](#throughput)) |
| The worker cannot connect                | Wrong `DATABASE_URL` in the worker's environment             | Give the worker the same variables as the API                               |

## References

- [pg-boss](https://github.com/timgit/pg-boss)
- [Vercel: waitUntil](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package#waituntil)
- [Netlify Functions API](https://docs.netlify.com/build/functions/api/)
- [Scheduling](scheduling.md), [New job](../recipes/new-job.md)
