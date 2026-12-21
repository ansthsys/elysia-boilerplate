import { apiKey } from '@better-auth/api-key'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { admin, openAPI } from 'better-auth/plugins'
import { env, isProduction } from '#config/env'
import { db } from '#infra/db/client'
import * as schema from '#infra/db/schema/index'
import { sendMail } from '#infra/mail'
import { welcomeHooks } from '#jobs/welcome'
import { resetPassword } from '#mail/reset-password'
import { verifyEmail } from '#mail/verify-email'
import { ac, DEFAULT_ROLE, roles } from '#shared'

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
	socialProviders:
		env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
			? { github: { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET } }
			: {},
	// Example: background jobs (docs/examples/background-jobs.md)
	databaseHooks: welcomeHooks,
	emailAndPassword: {
		enabled: true,
		minPasswordLength: 8,
		maxPasswordLength: 128,
		requireEmailVerification: env.AUTH_REQUIRE_EMAIL_VERIFICATION,
		resetPasswordTokenExpiresIn: 60 * 60,
		sendResetPassword: async ({ user, url }) => {
			await sendMail(user.email, resetPassword({ appName: env.APP_NAME, name: user.name, url, expiresInMinutes: 60 }))
		},
	},
	emailVerification: {
		sendOnSignUp: env.AUTH_REQUIRE_EMAIL_VERIFICATION,
		autoSignInAfterVerification: true,
		sendVerificationEmail: async ({ user, url }) => {
			await sendMail(user.email, verifyEmail({ appName: env.APP_NAME, name: user.name, url }))
		},
	},
	session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
	rateLimit: { enabled: env.RATE_LIMIT_ENABLED, window: 60, max: 20 },
	advanced: { useSecureCookies: isProduction },
	plugins: [
		...(env.OPENAPI_ENABLED ? [openAPI({ disableDefaultReference: true })] : []),
		...(env.ADMIN_ENABLED ? [admin({ ac, roles, defaultRole: DEFAULT_ROLE, adminRoles: ['admin'] })] : []),
		// The plugin's default per-key limit is 10 requests a day; the app-wide per-IP limiter applies instead.
		...(env.API_KEYS_ENABLED ? [apiKey({ apiKeyHeaders: 'x-api-key', rateLimit: { enabled: false } })] : []),
	],
})

export type AuthSession = typeof auth.$Infer.Session
export type AuthUser = AuthSession['user']
