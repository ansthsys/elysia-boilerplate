import { cors } from '@elysia/cors'
import { env } from '#config/env'

export const corsPlugin = cors({
	origin: env.CORS_ORIGINS,
	credentials: true,
	allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'X-Api-Key'],
	exposeHeaders: ['X-Request-Id'],
	maxAge: 600,
})
