import { count, desc, eq, sum } from 'drizzle-orm'
import { db } from '#infra/db/client'
import { files } from '#infra/db/schema/files'
import { pageWindow } from '#shared'
import type { FileListQuery } from './model'

export async function findById(id: string) {
	const [row] = await db.select().from(files).where(eq(files.id, id)).limit(1)
	return row
}

export async function listByOwner(ownerId: string, query: FileListQuery) {
	const { limit, offset } = pageWindow(query)
	const where = eq(files.ownerId, ownerId)
	const [rows, [total]] = await Promise.all([
		db.select().from(files).where(where).orderBy(desc(files.createdAt)).limit(limit).offset(offset),
		db.select({ value: count() }).from(files).where(where),
	])
	return { rows, total: total?.value ?? 0 }
}

export async function insert(row: typeof files.$inferInsert) {
	const [inserted] = await db.insert(files).values(row).returning()
	return inserted
}

export async function remove(id: string) {
	await db.delete(files).where(eq(files.id, id))
}

export async function stats() {
	const [row] = await db.select({ total: count(), totalBytes: sum(files.size) }).from(files)
	return { total: row?.total ?? 0, totalBytes: Number(row?.totalBytes ?? 0) }
}
