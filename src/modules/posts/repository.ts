import { and, count, desc, eq, ilike, inArray, type SQL } from 'drizzle-orm'
import { db } from '#infra/db/client'
import { posts } from '#infra/db/schema/posts'
import { type PageInput, pageWindow } from '#shared'
import type { MyPostsQuery, PostCreate, PostListQuery, PostUpdate } from './model'

async function page(where: SQL | undefined, query: PageInput) {
	const { limit, offset } = pageWindow(query)
	const [rows, [total]] = await Promise.all([
		db.select().from(posts).where(where).orderBy(desc(posts.createdAt)).limit(limit).offset(offset),
		db.select({ value: count() }).from(posts).where(where),
	])
	return { rows, total: total?.value ?? 0 }
}

export async function findById(id: string) {
	const [row] = await db.select().from(posts).where(eq(posts.id, id)).limit(1)
	return row
}

export async function listPublished(query: PostListQuery) {
	return page(
		and(
			eq(posts.status, 'published'),
			query.q ? ilike(posts.title, `%${query.q}%`) : undefined,
			query.categoryId ? eq(posts.categoryId, query.categoryId) : undefined,
		),
		query,
	)
}

export async function listByAuthor(authorId: string, query: MyPostsQuery) {
	return page(and(eq(posts.authorId, authorId), query.status ? eq(posts.status, query.status) : undefined), query)
}

export async function listByStatus(status: 'draft' | 'pending_review' | 'published') {
	return db.select().from(posts).where(eq(posts.status, status)).orderBy(desc(posts.createdAt))
}

export async function countByAuthors(authorIds: string[]) {
	if (authorIds.length === 0) return []
	return db
		.select({ authorId: posts.authorId, count: count() })
		.from(posts)
		.where(inArray(posts.authorId, authorIds))
		.groupBy(posts.authorId)
}

export async function insert(authorId: string, input: PostCreate) {
	const [row] = await db
		.insert(posts)
		.values({ ...input, authorId })
		.returning()
	return row
}

export async function update(id: string, input: PostUpdate & { publishedAt?: Date }) {
	const [row] = await db
		.update(posts)
		.set({ ...input, updatedAt: new Date() })
		.where(eq(posts.id, id))
		.returning()
	return row
}

export async function remove(id: string) {
	await db.delete(posts).where(eq(posts.id, id))
}

export async function countByStatus() {
	return db.select({ status: posts.status, count: count() }).from(posts).groupBy(posts.status)
}
