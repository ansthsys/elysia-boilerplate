import { eq } from 'drizzle-orm'
import { db } from '#infra/db/client'
import { createUser } from '#infra/db/factories/users'
import { users } from '#infra/db/schema/auth'
import { logger } from '#infra/logger'
import type { Seeder } from './index'

const DEMO_PASSWORD = 'password1234'
const DEMO_USERS = [
	{ name: 'Demo Admin', email: 'admin@example.test', role: 'admin' },
	{ name: 'Demo Member', email: 'member@example.test', role: 'member' },
] as const

export const usersSeeder: Seeder = {
	name: 'users',
	async run() {
		for (const demo of DEMO_USERS) {
			const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, demo.email)).limit(1)
			if (!existing) await createUser({ ...demo, password: DEMO_PASSWORD })
		}
		logger.info(
			{ users: DEMO_USERS.map(({ email, role }) => ({ email, role })), demoPassword: DEMO_PASSWORD },
			'demo users ready',
		)
	},
}
