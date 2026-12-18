import { Elysia } from 'elysia'
import { corsPlugin } from '#http/plugins/cors'
import { errorHandler } from '#http/plugins/error-handler'
import { rateLimitPlugin } from '#http/plugins/rate-limit'
import { requestLogger } from '#http/plugins/request-logger'
import { securityHeaders } from '#http/plugins/security-headers'

export const app = new Elysia({ name: 'app' })
	.use(securityHeaders)
	.use(requestLogger)
	.use(errorHandler)
	.use(corsPlugin)
	.use(rateLimitPlugin)

export type App = typeof app
