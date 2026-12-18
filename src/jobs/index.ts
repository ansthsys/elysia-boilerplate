import { boss } from '#infra/boss'
import { logger } from '#infra/logger'

/** Starts pg-boss. Workers and schedules run only where `runWorkers` is true. */
export async function startJobs({ runWorkers }: { runWorkers: boolean }) {
	boss.on('error', (error) => logger.error({ err: error }, 'pg-boss error'))
	await boss.start()
	if (!runWorkers) return
	logger.info('job workers started')
}

export async function stopJobs() {
	await boss.stop({ graceful: true, timeout: 10_000 })
}
