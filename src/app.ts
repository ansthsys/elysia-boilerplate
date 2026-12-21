import { Elysia } from 'elysia'
import { env } from '#config/env'
import { authRoutes } from '#http/plugins/auth-routes'
import { corsPlugin } from '#http/plugins/cors'
import { errorHandler } from '#http/plugins/error-handler'
import { openapiPlugin } from '#http/plugins/openapi'
import { rateLimitPlugin } from '#http/plugins/rate-limit'
import { requestLogger } from '#http/plugins/request-logger'
import { securityHeaders } from '#http/plugins/security-headers'
import { ok } from '#http/responses'
import { adminModule } from '#modules/admin/index'
import { auditModule } from '#modules/audit/index'
import { categoriesModule } from '#modules/categories/index'
import { filesModule } from '#modules/files/index'
import { healthModule } from '#modules/health/index'
import { notificationsModule } from '#modules/notifications/index'
import { postsModule } from '#modules/posts/index'
import { realtimeModule } from '#modules/realtime/index'
import pkg from '../package.json'

export const app = new Elysia({ name: 'app' })
	.use(securityHeaders)
	.use(requestLogger)
	// Before errorHandler: its onError adds Retry-After, and errorHandler ends the onError chain.
	.use(rateLimitPlugin)
	.use(errorHandler)
	.use(corsPlugin)
	.use(openapiPlugin)
	.get('/', () => ok({ name: env.APP_NAME, version: pkg.version, docs: env.OPENAPI_ENABLED ? '/docs' : null }), {
		detail: { hide: true },
	})
	.use(healthModule)
	.use(authRoutes)
	// Examples: removable, see docs/recipes/remove-an-example.md
	.use(categoriesModule)
	.use(postsModule)
	.use(filesModule)
	.use(adminModule)
	.use(notificationsModule)
	.use(auditModule)
	.use(realtimeModule)

export type App = typeof app
