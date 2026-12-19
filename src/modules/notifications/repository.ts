import { and, count, desc, eq, isNull } from 'drizzle-orm'
import { db } from '#infra/db/client'
import { users } from '#infra/db/schema/auth'
import { notifications } from '#infra/db/schema/notifications'
import { pageWindow } from '#shared'
import type { NotificationListQuery } from './model'

export async function insert(row: typeof notifications.$inferInsert) {
	const [inserted] = await db.insert(notifications).values(row).returning()
	return inserted
}

export async function findById(id: string) {
	const [row] = await db.select().from(notifications).where(eq(notifications.id, id)).limit(1)
	return row
}

export async function list(userId: string, query: NotificationListQuery) {
	const { limit, offset } = pageWindow(query)
	const where = and(eq(notifications.userId, userId), query.unread ? isNull(notifications.readAt) : undefined)
	const [rows, [total]] = await Promise.all([
		db.select().from(notifications).where(where).orderBy(desc(notifications.createdAt)).limit(limit).offset(offset),
		db.select({ value: count() }).from(notifications).where(where),
	])
	return { rows, total: total?.value ?? 0 }
}

export async function countUnread(userId: string) {
	const [row] = await db
		.select({ value: count() })
		.from(notifications)
		.where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
	return row?.value ?? 0
}

export async function markRead(id: string) {
	const [row] = await db
		.update(notifications)
		.set({ readAt: new Date(), updatedAt: new Date() })
		.where(eq(notifications.id, id))
		.returning()
	return row
}

export async function markAllRead(userId: string) {
	const rows = await db
		.update(notifications)
		.set({ readAt: new Date(), updatedAt: new Date() })
		.where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
		.returning({ id: notifications.id })
	return rows.length
}

export async function findUserEmail(userId: string) {
	const [row] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1)
	return row?.email
}
