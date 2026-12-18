import { Elysia } from 'elysia'
import { env } from '#config/env'
import { NotFoundError } from '#http/errors'
import { auth } from '#infra/auth/index'

export const authRoutes = new Elysia({ name: 'plugin.auth-routes' }).all(
	'/api/auth/*',
	async ({ request }) => {
		if (!env.AUTH_ENABLED) throw new NotFoundError('Route')
		return auth.handler(request)
	},
	{ parse: 'none', detail: { hide: true } },
)
