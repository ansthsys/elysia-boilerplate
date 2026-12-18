import { and, count, desc, eq } from 'drizzle-orm'
import { db } from '#infra/db/client'
import { auditLogs } from '#infra/db/schema/audit-logs'
import type { AuditListQuery } from './model'

export async function insert(row: typeof auditLogs.$inferInsert) {
	const [inserted] = await db.insert(auditLogs).values(row).returning()
	return inserted
}

export async function list(query: AuditListQuery) {
	const where = and(
		query.actorId ? eq(auditLogs.actorId, query.actorId) : undefined,
		query.resourceType ? eq(auditLogs.resourceType, query.resourceType) : undefined,
		query.action ? eq(auditLogs.action, query.action) : undefined,
	)
	const [rows, [total]] = await Promise.all([
		db
			.select()
			.from(auditLogs)
			.where(where)
			.orderBy(desc(auditLogs.createdAt))
			.limit(query.perPage)
			.offset((query.page - 1) * query.perPage),
		db.select({ value: count() }).from(auditLogs).where(where),
	])
	return { rows, total: total?.value ?? 0 }
}
