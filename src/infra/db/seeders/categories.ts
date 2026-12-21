import { eq } from 'drizzle-orm'
import { db } from '#infra/db/client'
import { createCategory } from '#infra/db/factories/categories'
import { categories } from '#infra/db/schema/categories'
import type { Seeder } from './index'

export const categoriesSeeder: Seeder = {
	name: 'categories',
	async run() {
		for (const name of ['News', 'Guides', 'Releases']) {
			const [existing] = await db.select({ id: categories.id }).from(categories).where(eq(categories.name, name))
			if (!existing) await createCategory({ name })
		}
	},
}
