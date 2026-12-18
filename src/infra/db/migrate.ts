import { migrate } from 'drizzle-orm/bun-sql/migrator'
import { logger } from '#infra/logger'
import { closeDatabase, db } from './client'

export async function runMigrations() {
	await migrate(db, { migrationsFolder: 'drizzle' })
}

if (import.meta.main) {
	try {
		await runMigrations()
		logger.info('migrations applied')
	} catch (error) {
		logger.error({ err: error }, 'migration failed')
		process.exitCode = 1
	} finally {
		await closeDatabase()
	}
}
