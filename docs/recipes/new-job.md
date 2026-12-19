# New job

## Goal

Add a background job, for example `export-report`, that a service enqueues and a worker processes with retries.

## Steps

### 1. Define the queue, payload and worker

`src/jobs/export-report.ts`:

```ts
export const EXPORT_REPORT = 'export-report'

export interface ExportReportJob {
	userId: string
	requestId?: string
}

export async function queueExportReport(data: ExportReportJob) {
	return boss.send(EXPORT_REPORT, data, { retryLimit: 3, retryBackoff: true })
}
```

```ts
export async function workExportReport(pollingIntervalSeconds?: number) {
	await boss.createQueue(EXPORT_REPORT)
	await boss.work<ExportReportJob>(EXPORT_REPORT, { pollingIntervalSeconds }, async ([job]) => {
		if (!job) return
		await buildReport(job.data.userId)
		logger.info({ jobId: job.id, queue: EXPORT_REPORT, requestId: job.data.requestId }, 'job completed')
	})
}
```

Throw to fail the job; pg-boss retries it until `retryLimit`. For a queue that receives bursts, add `localConcurrency` and `burstWhenBatchFull` (see [Throughput](../guides/background-jobs.md#throughput)).

### 2. Register it

Add `await workExportReport(pollingIntervalSeconds)` to `startJobs` in `src/jobs/index.ts`, after `if (!runWorkers) return`. For a recurring job, also call `boss.schedule(...)` there (see [Scheduling](../guides/scheduling.md)).

### 3. Enqueue it

From a service (`await queueExportReport({ userId: actor.id })`), or from a controller when you want the request id: `queueExportReport({ userId: user.id, requestId: requestIdOf(request) })`.

### 4. Test it

Start the workers in the test file and poll for the effect:

```ts
beforeAll(() => startJobs({ runWorkers: true, pollingIntervalSeconds: 0.5 }))
afterAll(() => stopJobs())

it('builds the report', async () => {
	await queueExportReport({ userId: user.id })
	// poll until the side effect appears (see waitFor in test/jobs.test.ts)
})
```

### 5. Document it

Describe the job in your docs and add a coverage row.

## Verify

```bash
bun test test/jobs.test.ts
bun run worker   # logs "job workers started"; enqueue once and see "job completed"
```

## References

- [Background jobs](../guides/background-jobs.md)
- [pg-boss](https://github.com/timgit/pg-boss)
