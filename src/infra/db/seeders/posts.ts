import { eq } from 'drizzle-orm'
import { db } from '#infra/db/client'
import { createPost } from '#infra/db/factories/posts'
import { users } from '#infra/db/schema/auth'
import { categories } from '#infra/db/schema/categories'
import { posts } from '#infra/db/schema/posts'
import type { Seeder } from './index'

const STATUSES = [
	'published',
	'published',
	'published',
	'published',
	'pending_review',
	'pending_review',
	'draft',
] as const

export const postsSeeder: Seeder = {
	name: 'posts',
	async run() {
		const [member] = await db.select({ id: users.id }).from(users).where(eq(users.email, 'member@example.test'))
		if (!member) throw new Error('posts seeder: run the users seeder first (member@example.test is missing)')
		const [existing] = await db.select({ id: posts.id }).from(posts).where(eq(posts.authorId, member.id)).limit(1)
		if (existing) return
		const categoryIds = (await db.select({ id: categories.id }).from(categories)).map((category) => category.id)
		for (let index = 0; index < 10; index++) {
			const status = STATUSES[index % STATUSES.length] ?? 'draft'
			await createPost({
				authorId: member.id,
				categoryId: categoryIds[index % Math.max(categoryIds.length, 1)] ?? null,
				status,
				publishedAt: status === 'published' ? new Date() : null,
			})
		}
	},
}
