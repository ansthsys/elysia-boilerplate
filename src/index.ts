import { env } from '#config/env'
import { closeDatabase } from '#infra/db/client'
import { logger } from '#infra/logger'
import { app } from './app'

export default app

if (import.meta.main && !env.VERCEL) {
	app.listen({ hostname: env.HOST, port: env.PORT })
	logger.info({ url: `http://${env.HOST}:${env.PORT}` }, 'server listening')

	let stopping = false
	const shutdown = async (signal: string) => {
		if (stopping) return
		stopping = true
		logger.info({ signal }, 'shutting down')
		try {
			await app.stop()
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
