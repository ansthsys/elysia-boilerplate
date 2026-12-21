import { boss } from '#infra/boss'
import { logger } from '#infra/logger'
import { schedulePostsDigest, workPostsDigest } from './posts-digest'
import { workSendMail } from './send-mail'

/** Starts pg-boss. Workers and schedules run only where `runWorkers` is true. */
export async function startJobs({
	runWorkers,
	pollingIntervalSeconds,
}: {
	runWorkers: boolean
	pollingIntervalSeconds?: number
}) {
	boss.on('error', (error) => logger.error({ err: error }, 'pg-boss error'))
	await boss.start()
	if (!runWorkers) return
	await workSendMail(pollingIntervalSeconds)
	await workPostsDigest(pollingIntervalSeconds)
	await schedulePostsDigest()
	logger.info('job workers started')
}

export async function stopJobs() {
	await boss.stop({ graceful: true, timeout: 10_000 })
}
