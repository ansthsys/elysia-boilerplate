import type { User } from 'better-auth'
import { env } from '#config/env'
import { logger } from '#infra/logger'
import { welcome } from '#mail/welcome'
import { queueMail } from './send-mail'

export const welcomeHooks = {
	user: {
		create: {
			after: async (user: User) => {
				// A welcome email must never block sign-up; it fails here when pg-boss has not started in this process.
				try {
					await queueMail(user.email, welcome({ appName: env.APP_NAME, name: user.name, appUrl: env.APP_URL }))
				} catch (error) {
					logger.warn({ err: error, userId: user.id }, 'welcome email not queued')
				}
			},
		},
	},
}
