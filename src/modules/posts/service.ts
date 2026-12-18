import { env } from '#config/env'
import { ConflictError, ForbiddenError, NotFoundError, UnprocessableError } from '#http/errors'
import { type Actor, can } from '#infra/auth/access'
import * as AuditService from '#modules/audit/service'
import * as CategoryService from '#modules/categories/service'
import * as NotificationService from '#modules/notifications/service'
import { pageMeta } from '#shared'
import type { MyPostsQuery, Post, PostCreate, PostListQuery, PostUpdate } from './model'
import * as repository from './repository'

const isOwnerOr = (actor: Actor, post: Post, action: 'update' | 'delete') =>
	post.authorId === actor.id || can(actor, { post: [action] })

async function assertCategory(categoryId: string | null | undefined) {
	if (categoryId && !(await CategoryService.exists(categoryId)))
		throw UnprocessableError.field('categoryId', 'Category does not exist')
}

export async function listPublished(query: PostListQuery) {
	const { rows, total } = await repository.listPublished(query)
	return { items: rows, meta: pageMeta(query, total) }
}

export async function listMine(actor: Actor, query: MyPostsQuery) {
	const { rows, total } = await repository.listByAuthor(actor.id, query)
	return { items: rows, meta: pageMeta(query, total) }
}

export async function get(id: string) {
	const post = await repository.findById(id)
	if (!post) throw new NotFoundError('Post')
	return post
}

/** Published posts are public; drafts and pending posts exist only for their author and editors (others get 404). */
export async function getVisible(id: string, loadViewer: () => Promise<Actor | null>) {
	const post = await get(id)
	if (post.status === 'published') return post
	const viewer = await loadViewer()
	if (!viewer || !isOwnerOr(viewer, post, 'update')) throw new NotFoundError('Post')
	return post
}

export async function create(actor: Actor, input: PostCreate) {
	await assertCategory(input.categoryId)
	const post = await repository.insert(actor.id, input)
	if (!post) throw new Error('Insert returned no row')
	return post
}

export async function update(actor: Actor, id: string, input: PostUpdate) {
	const post = await get(id)
	if (!isOwnerOr(actor, post, 'update')) throw new ForbiddenError()
	const publishing = input.status === 'published' && post.status !== 'published'
	if (publishing && !can(actor, { post: ['update'] }))
		throw UnprocessableError.field('status', 'Authors cannot publish; ask an editor to review the post')
	await assertCategory(input.categoryId)
	const updated = await repository.update(id, { ...input, ...(publishing && { publishedAt: new Date() }) })
	if (!updated) throw new NotFoundError('Post')
	await AuditService.record(actor, 'post.updated', { type: 'post', id }, { fields: Object.keys(input) })
	return updated
}

export async function remove(actor: Actor, id: string) {
	const post = await get(id)
	if (!isOwnerOr(actor, post, 'delete')) throw new ForbiddenError()
	await repository.remove(id)
	await AuditService.record(actor, 'post.deleted', { type: 'post', id })
}

export async function publish(actor: Actor, id: string) {
	const post = await get(id)
	if (post.status === 'published') throw new ConflictError('Post is already published')
	const published = await repository.update(id, { status: 'published', publishedAt: new Date() })
	if (!published) throw new NotFoundError('Post')
	await AuditService.record(actor, 'post.published', { type: 'post', id })
	// Example: notifications (docs/examples/notifications.md)
	await NotificationService.notify(published.authorId, {
		type: 'post.published',
		title: 'Your post was published',
		body: published.title,
		url: `${env.APP_URL}/api/posts/${published.id}`,
		email: true,
	})
	return published
}

export async function listPendingReview() {
	return repository.listByStatus('pending_review')
}

export async function countByAuthors(authorIds: string[]) {
	const rows = await repository.countByAuthors(authorIds)
	return new Map(rows.map((row) => [row.authorId, row.count]))
}

export async function countByStatus() {
	const counts = { draft: 0, pending_review: 0, published: 0 }
	for (const row of await repository.countByStatus()) counts[row.status] = row.count
	return counts
}
