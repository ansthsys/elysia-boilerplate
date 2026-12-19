# Email and jobs

## Email

Full guide: [Email](../../../../docs/guides/email.md).

- Send with `await sendMail(to, template(data))` from `#infra/mail`. Without `SMTP_HOST` the message is printed to the console; Mailpit catches it in development.
- Templates live in `src/mail/<name>.ts` and are pure: data in, `{ subject, text, html? }` out; no env, no I/O, no current date. `text` contains every link.
- Escape user data in HTML with `escapeHtml` and wrap it with `layout` from `src/mail/layout.ts`.
- Auth emails (verification, password reset) are awaited inside the Better Auth callbacks.
- Another provider: [Swap email provider](../../../../docs/recipes/swap-email-provider.md). Deliverability (SPF, DKIM, DMARC): [Email deliverability](../../../../docs/reference/email-deliverability.md).

## Jobs

Jobs are an example module built on pg-boss. Full guides: [Background jobs](../../../../docs/guides/background-jobs.md) and [Scheduling](../../../../docs/guides/scheduling.md).

- New job: [New job](../../../../docs/recipes/new-job.md). One file in `src/jobs/` exports the queue name, the payload type, a `queue...()` function and a `work...()` registration; `src/jobs/index.ts` registers it.
- `pg-boss` is imported only in `src/infra/boss.ts`, `src/jobs/**` and `src/worker.ts`.
- Enqueue in the same transaction as the data with `boss.send(name, data, { db: fromDrizzle(tx, sql) })`.
- `JOBS_IN_PROCESS=true` runs workers inside the server; `false` needs `bun run worker`.
- A handler must be safe to retry: a failed job runs again.
- Queue emails with `queueMail(to, message)` when the request must not wait for SMTP.
