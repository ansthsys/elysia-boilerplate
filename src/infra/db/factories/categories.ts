import { faker } from '@faker-js/faker'
import { db } from '#infra/db/client'
import { categories } from '#infra/db/schema/categories'

type NewCategory = typeof categories.$inferInsert

export function buildCategory(overrides: Partial<NewCategory> = {}): NewCategory {
	return { name: `${faker.commerce.department()} ${faker.string.alphanumeric(6)}`, ...overrides }
}

export async function createCategory(overrides: Partial<NewCategory> = {}) {
	const [row] = await db.insert(categories).values(buildCategory(overrides)).returning()
	if (!row) throw new Error('createCategory: insert returned no row')
	return row
}
