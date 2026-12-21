import { eq } from 'drizzle-orm'
import { Elysia } from 'elysia'
import { env } from '#config/env'
import { ForbiddenError, NotFoundError, UnauthorizedError } from '#http/errors'
import { setRequestUser } from '#http/plugins/request-logger'
import { type AuthSession, type AuthUser, auth } from '#infra/auth/index'
import { db } from '#infra/db/client'
import { users } from '#infra/db/schema/auth'
import { hasPermission, type Permissions, type Role } from '#shared'

const security: Record<string, string[]>[] = env.API_KEYS_ENABLED
	? [{ sessionCookie: [] }, { apiKey: [] }]
	: [{ sessionCookie: [] }]

async function findUserById(id: string) {
	const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1)
	return user
}

async function requireUser(request: Request): Promise<{ user: AuthUser; session: AuthSession['session'] | null }> {
	if (!env.AUTH_ENABLED) throw new UnauthorizedError()
	const session = await auth.api.getSession({ headers: request.headers })
	if (session) {
		setRequestUser(request, session.user.id)
		return { user: session.user, session: session.session }
	}
	const key = env.API_KEYS_ENABLED ? request.headers.get('x-api-key') : null
	if (key) {
		const result = await auth.api.verifyApiKey({ body: { key } })
		if (result.valid && result.key) {
			const user = await findUserById(result.key.referenceId)
			if (user && !user.banned) {
				setRequestUser(request, user.id)
				return { user, session: null }
			}
		}
	}
	throw new UnauthorizedError()
}

/** The signed-in user for routes that also serve anonymous visitors; `null` when auth is off or there is no session. */
export async function optionalUser(request: Request): Promise<AuthUser | null> {
	if (!env.AUTH_ENABLED) return null
	const session = await auth.api.getSession({ headers: request.headers })
	if (!session) return null
	setRequestUser(request, session.user.id)
	return session.user
}

function requireAdminFeature() {
	if (!env.AUTH_ENABLED || !env.ADMIN_ENABLED) throw new NotFoundError('Route')
}

const adminDetail = env.AUTH_ENABLED && env.ADMIN_ENABLED ? { security } : { hide: true }

/** Route guards: `auth: true`, `role: 'admin'`, `permission: { post: ['delete'] }`. */
export const authGuard = new Elysia({ name: 'plugin.auth-guard' }).macro({
	auth: {
		detail: { security },
		resolve: async ({ request }) => requireUser(request),
	},
	role: (allowed: Role | Role[]) => ({
		detail: adminDetail,
		resolve: async ({ request }) => {
			requireAdminFeature()
			const context = await requireUser(request)
			const roles = Array.isArray(allowed) ? allowed : [allowed]
			if (!roles.includes((context.user.role ?? 'member') as Role)) throw new ForbiddenError()
			return context
		},
	}),
	permission: (permissions: Permissions) => ({
		detail: adminDetail,
		resolve: async ({ request }) => {
			requireAdminFeature()
			const context = await requireUser(request)
			if (!hasPermission(context.user.role, permissions)) throw new ForbiddenError()
			return context
		},
	}),
})
