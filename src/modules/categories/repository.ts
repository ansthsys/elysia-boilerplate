import { asc, eq } from 'drizzle-orm'
import { db } from '#infra/db/client'
import { categories } from '#infra/db/schema/categories'
import type { CategoryCreate, CategoryUpdate } from './model'

export async function list() {
	return db.select().from(categories).orderBy(asc(categories.name))
}

export async function findById(id: string) {
	const [row] = await db.select().from(categories).where(eq(categories.id, id)).limit(1)
	return row
}

export async function findByName(name: string) {
	const [row] = await db.select().from(categories).where(eq(categories.name, name)).limit(1)
	return row
}

export async function insert(input: CategoryCreate) {
	const [row] = await db.insert(categories).values(input).returning()
	return row
}

export async function update(id: string, input: CategoryUpdate) {
	const [row] = await db
		.update(categories)
		.set({ ...input, updatedAt: new Date() })
		.where(eq(categories.id, id))
		.returning()
	return row
}

export async function remove(id: string) {
	await db.delete(categories).where(eq(categories.id, id))
}
