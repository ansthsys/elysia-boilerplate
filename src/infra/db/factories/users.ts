import { faker } from '@faker-js/faker'
import { eq } from 'drizzle-orm'
import { auth } from '#infra/auth/index'
import { db } from '#infra/db/client'
import { users } from '#infra/db/schema/auth'
import type { Role } from '#shared'

export function buildUser(overrides: { name?: string; email?: string; password?: string } = {}) {
	return {
		name: overrides.name ?? faker.person.fullName(),
		email: overrides.email ?? faker.internet.email({ provider: `${faker.string.alphanumeric(8)}.test` }).toLowerCase(),
		password: overrides.password ?? 'password1234',
	}
}

export async function createUser(overrides: { name?: string; email?: string; password?: string; role?: Role } = {}) {
	const input = buildUser(overrides)
	const { user } = await auth.api.signUpEmail({ body: input })
	if (overrides.role && overrides.role !== user.role)
		await db.update(users).set({ role: overrides.role }).where(eq(users.id, user.id))
	return { ...user, role: overrides.role ?? user.role, password: input.password }
}
