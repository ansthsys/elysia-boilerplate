import { and, count, desc, eq, ilike, isNull, ne, or, sql } from 'drizzle-orm'
import { db } from '#infra/db/client'
import { users } from '#infra/db/schema/auth'
import { pageWindow } from '#shared'
import type { AdminUserListQuery } from './model'

export async function userCounts() {
	const [row] = await db
		.select({
			total: count(),
			admins: sql<number>`count(*) filter (where ${users.role} = 'admin')`.mapWith(Number),
			banned: sql<number>`count(*) filter (where ${users.banned})`.mapWith(Number),
		})
		.from(users)
	return { total: row?.total ?? 0, admins: row?.admins ?? 0, banned: row?.banned ?? 0 }
}

export async function listUsers(query: AdminUserListQuery) {
	const { limit, offset } = pageWindow(query)
	const where = query.q ? or(ilike(users.name, `%${query.q}%`), ilike(users.email, `%${query.q}%`)) : undefined
	const [rows, [total]] = await Promise.all([
		db
			.select({
				id: users.id,
				name: users.name,
				email: users.email,
				role: users.role,
				banned: users.banned,
				createdAt: users.createdAt,
			})
			.from(users)
			.where(where)
			.orderBy(desc(users.createdAt))
			.limit(limit)
			.offset(offset),
		db.select({ value: count() }).from(users).where(where),
	])
	return { rows, total: total?.value ?? 0 }
}

export async function listAdminEmails() {
	const rows = await db
		.select({ email: users.email })
		.from(users)
		.where(and(eq(users.role, 'admin'), or(isNull(users.banned), ne(users.banned, true))))
	return rows.map((row) => row.email)
}
