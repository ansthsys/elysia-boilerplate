import { closeDatabase } from '#infra/db/client'
import { logger } from '#infra/logger'
import { startJobs, stopJobs } from '#jobs/index'

if (import.meta.main) {
	await startJobs({ runWorkers: true })
	logger.info('worker started')

	let stopping = false
	const shutdown = async (signal: string) => {
		if (stopping) return
		stopping = true
		logger.info({ signal }, 'shutting down')
		try {
			await stopJobs()
			await closeDatabase()
			process.exit(0)
		} catch (error) {
			logger.error({ err: error }, 'shutdown failed')
			process.exit(1)
		}
	}
	process.on('SIGTERM', () => void shutdown('SIGTERM'))
	process.on('SIGINT', () => void shutdown('SIGINT'))
}
