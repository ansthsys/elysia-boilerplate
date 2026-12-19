import { describe, expect, it } from 'bun:test'
import { actingAs, api, createPost, createUser } from './helpers'

const unique = () => `post-${Bun.randomUUIDv7()}`

describe('GET /api/posts', () => {
	it('lists only published posts publicly', async () => {
		const author = await createUser()
		const title = unique()
		const published = await createPost({ authorId: author.id, title, status: 'published' })
		const draft = await createPost({ authorId: author.id, title, status: 'draft' })
		const { status, data } = await api.api.posts.get({ query: { q: title, page: 1, perPage: 20 } })
		expect(status).toBe(200)
		const ids = data?.data.map((post) => post.id)
		expect(ids).toContain(published.id)
		expect(ids).not.toContain(draft.id)
	})

	it('paginates with meta', async () => {
		const author = await createUser()
		const title = unique()
		for (let index = 0; index < 3; index++) await createPost({ authorId: author.id, title, status: 'published' })
		const { data } = await api.api.posts.get({ query: { q: title, page: 1, perPage: 2 } })
		expect(data?.data.length).toBe(2)
		expect(data?.meta.total).toBeGreaterThanOrEqual(3)
		expect(data?.meta.totalPages).toBeGreaterThanOrEqual(2)
	})

	it('applies the page defaults when the typed client omits them', async () => {
		const { status, data } = await api.api.posts.get({ query: { q: unique() } })
		expect(status).toBe(200)
		expect(data?.meta).toMatchObject({ page: 1, perPage: 20 })
	})

	it('filters by q', async () => {
		const author = await createUser()
		const title = unique()
		const match = await createPost({ authorId: author.id, title, status: 'published' })
		await createPost({ authorId: author.id, title: unique(), status: 'published' })
		const { data } = await api.api.posts.get({ query: { q: title, page: 1, perPage: 20 } })
		expect(data?.data.map((post) => post.id)).toEqual([match.id])
	})
})

describe('POST /api/posts', () => {
	it('returns 401 when creating without a session', async () => {
		const { status, error } = await api.api.posts.post({ title: 'x', body: 'y' })
		expect(status).toBe(401)
		expect(error?.value).toMatchObject({ error: { code: 'UNAUTHORIZED' } })
	})

	it('creates a draft for a member', async () => {
		const { headers } = await actingAs('member')
		const { status, data } = await api.api.posts.post({ title: 'Hello', body: 'World' }, { headers })
		expect(status).toBe(201)
		expect(data?.data.status).toBe('draft')
	})

	it('returns 422 for an unknown categoryId', async () => {
		const { headers } = await actingAs('member')
		const { status, error } = await api.api.posts.post(
			{ title: 'Hello', body: 'World', categoryId: crypto.randomUUID() },
			{ headers },
		)
		expect(status).toBe(422)
		expect(error?.value).toMatchObject({ error: { details: [{ path: '/categoryId' }] } })
	})
})

describe('GET /api/posts/:id', () => {
	it('hides a draft from other users with 404', async () => {
		const author = await createUser()
		const draft = await createPost({ authorId: author.id })
		const { headers } = await actingAs('member')
		expect((await api.api.posts({ id: draft.id }).get()).status).toBe(404)
		expect((await api.api.posts({ id: draft.id }).get({ headers })).status).toBe(404)
	})

	it('shows a draft to its author', async () => {
		const { user, headers } = await actingAs('member')
		const draft = await createPost({ authorId: user.id })
		const { status, data } = await api.api.posts({ id: draft.id }).get({ headers })
		expect(status).toBe(200)
		expect(data?.data.id).toBe(draft.id)
	})
})

describe('PATCH /api/posts/:id', () => {
	it('lets the author update their post', async () => {
		const { user, headers } = await actingAs('member')
		const post = await createPost({ authorId: user.id })
		const { status, data } = await api.api.posts({ id: post.id }).patch({ title: 'Updated' }, { headers })
		expect(status).toBe(200)
		expect(data?.data.title).toBe('Updated')
	})

	it("returns 403 when a member updates someone else's post", async () => {
		const author = await createUser()
		const post = await createPost({ authorId: author.id })
		const { headers } = await actingAs('member')
		expect((await api.api.posts({ id: post.id }).patch({ title: 'Nope' }, { headers })).status).toBe(403)
	})

	it('returns 404 before 403 for a missing post', async () => {
		const { headers } = await actingAs('member')
		const { status } = await api.api.posts({ id: crypto.randomUUID() }).patch({ title: 'Nope' }, { headers })
		expect(status).toBe(404)
	})

	it('lets an admin update any post', async () => {
		const author = await createUser()
		const post = await createPost({ authorId: author.id })
		const { headers } = await actingAs('admin')
		expect((await api.api.posts({ id: post.id }).patch({ title: 'Edited' }, { headers })).status).toBe(200)
	})

	it('prevents authors from publishing via PATCH', async () => {
		const { user, headers } = await actingAs('member')
		const post = await createPost({ authorId: user.id })
		const { status, error } = await api.api.posts({ id: post.id }).patch({ status: 'published' }, { headers })
		expect(status).toBe(422)
		expect(error?.value).toMatchObject({ error: { details: [{ path: '/status' }] } })
	})
})

describe('POST /api/posts/:id/publish', () => {
	it('publishes a pending post as admin', async () => {
		const author = await createUser()
		const post = await createPost({ authorId: author.id, status: 'pending_review' })
		const { headers } = await actingAs('admin')
		const { status, data } = await api.api.posts({ id: post.id }).publish.post(undefined, { headers })
		expect(status).toBe(200)
		expect(data?.data.status).toBe('published')
		expect(data?.data.publishedAt).toBeTruthy()
	})

	it('returns 409 when publishing twice', async () => {
		const author = await createUser()
		const post = await createPost({ authorId: author.id, status: 'pending_review' })
		const { headers } = await actingAs('admin')
		await api.api.posts({ id: post.id }).publish.post(undefined, { headers })
		expect((await api.api.posts({ id: post.id }).publish.post(undefined, { headers })).status).toBe(409)
	})
})

describe('DELETE /api/posts/:id', () => {
	it('deletes own post', async () => {
		const { user, headers } = await actingAs('member')
		const post = await createPost({ authorId: user.id, status: 'published' })
		expect((await api.api.posts({ id: post.id }).delete(undefined, { headers })).status).toBe(204)
		expect((await api.api.posts({ id: post.id }).get()).status).toBe(404)
	})
})

describe('GET /api/posts/mine', () => {
	it('lists my posts in all statuses', async () => {
		const { user, headers } = await actingAs('member')
		for (const status of ['draft', 'pending_review', 'published'] as const)
			await createPost({ authorId: user.id, status })
		const { data } = await api.api.posts.mine.get({ query: { page: 1, perPage: 20 }, headers })
		expect(new Set(data?.data.map((post) => post.status))).toEqual(new Set(['draft', 'pending_review', 'published']))
	})
})
