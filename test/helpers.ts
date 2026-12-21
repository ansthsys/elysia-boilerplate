import { treaty } from '@elysia/eden'
import { app } from '#app'
import { auth } from '#infra/auth/index'
import { createUser } from '#infra/db/factories/users'
import type { Role } from '#shared'

/** Typed client bound to the app instance: no server or port needed. */
export const api = treaty(app)

export async function signIn(email: string, password: string) {
	const { headers } = await auth.api.signInEmail({ body: { email, password }, returnHeaders: true })
	const cookie = headers
		.getSetCookie()
		.map((entry) => entry.split(';')[0])
		.join('; ')
	return { cookie }
}

/** Creates a user with the given role and returns it with headers for authenticated requests. */
export async function actingAs(role: Role = 'member') {
	const user = await createUser({ role })
	return { user, headers: await signIn(user.email, user.password) }
}

export * from '#infra/db/factories/categories'
export * from '#infra/db/factories/files'
export * from '#infra/db/factories/posts'
export * from '#infra/db/factories/users'
