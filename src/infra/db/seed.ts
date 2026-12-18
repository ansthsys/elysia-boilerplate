import { isProduction } from '#config/env'
import { logger } from '#infra/logger'
import { closeDatabase } from './client'
import { seeders } from './seeders/index'

if (import.meta.main) {
	const args = process.argv.slice(2)
	const names = args.filter((arg) => !arg.startsWith('--'))
	const unknown = names.filter((name) => !seeders.some((seeder) => seeder.name === name))
	const available = seeders.map((seeder) => seeder.name).join(', ') || 'none'

	try {
		if (isProduction && !args.includes('--force')) {
			throw new Error('Refusing to seed in production; pass --force to override')
		}
		if (unknown.length > 0) {
			throw new Error(`Unknown seeder(s): ${unknown.join(', ')}. Available: ${available}`)
		}
		const selected = names.length > 0 ? seeders.filter((seeder) => names.includes(seeder.name)) : seeders
		for (const seeder of selected) {
			await seeder.run()
			logger.info({ seeder: seeder.name }, 'seeder completed')
		}
		logger.info({ count: selected.length }, 'seeding finished')
	} catch (error) {
		logger.error({ err: error }, 'seeding failed')
		process.exitCode = 1
	} finally {
		await closeDatabase()
	}
}
