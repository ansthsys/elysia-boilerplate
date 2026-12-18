import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { openAPI } from 'better-auth/plugins'
import { env, isProduction } from '#config/env'
import { db } from '#infra/db/client'
import * as schema from '#infra/db/schema/index'
import { DEFAULT_ROLE } from '#shared'

export const auth = betterAuth({
	appName: env.APP_NAME,
	baseURL: env.APP_URL,
	basePath: '/api/auth',
	secret: env.BETTER_AUTH_SECRET,
	trustedOrigins: env.CORS_ORIGINS,
	database: drizzleAdapter(db, { provider: 'pg', usePlural: true, schema }),
	user: {
		additionalFields: {
			role: { type: 'string', required: false, input: false, defaultValue: DEFAULT_ROLE },
		},
	},
	emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128 },
	session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
	rateLimit: { enabled: env.RATE_LIMIT_ENABLED, window: 60, max: 20 },
	advanced: { useSecureCookies: isProduction },
	plugins: [...(env.OPENAPI_ENABLED ? [openAPI({ disableDefaultReference: true })] : [])],
})

export type AuthSession = typeof auth.$Infer.Session
export type AuthUser = AuthSession['user']
