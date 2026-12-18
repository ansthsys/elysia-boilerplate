import { Elysia } from 'elysia'
import { env } from '#config/env'
import { ForbiddenError, NotFoundError, UnauthorizedError } from '#http/errors'
import { setRequestUser } from '#http/plugins/request-logger'
import { auth } from '#infra/auth/index'
import { hasPermission, type Permissions, type Role } from '#shared'

const security = [{ sessionCookie: [] }]

async function requireUser(request: Request) {
	const session = env.AUTH_ENABLED ? await auth.api.getSession({ headers: request.headers }) : null
	if (!session) throw new UnauthorizedError()
	setRequestUser(request, session.user.id)
	return { user: session.user, session: session.session }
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
