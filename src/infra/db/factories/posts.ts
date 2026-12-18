import { faker } from '@faker-js/faker'
import { db } from '#infra/db/client'
import { posts } from '#infra/db/schema/posts'

type NewPost = typeof posts.$inferInsert

export function buildPost(overrides: Partial<NewPost> & { authorId: string }): NewPost {
	if (!overrides?.authorId) throw new Error('buildPost: authorId is required (create a user first)')
	return {
		title: faker.lorem.sentence({ min: 3, max: 8 }),
		body: faker.lorem.paragraphs(2),
		...overrides,
	}
}

export async function createPost(overrides: Partial<NewPost> & { authorId: string }) {
	const [row] = await db.insert(posts).values(buildPost(overrides)).returning()
	if (!row) throw new Error('createPost: insert returned no row')
	return row
}
