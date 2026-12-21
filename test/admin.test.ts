import { describe, expect, it } from 'bun:test'
import { actingAs, api, createFile, createPost, createUser } from './helpers'

describe('GET /api/admin/overview', () => {
	it('returns 403 for a member', async () => {
		const { headers } = await actingAs('member')
		expect((await api.api.admin.overview.get({ headers })).status).toBe(403)
	})

	it('returns overview counts for an admin', async () => {
		const { headers } = await actingAs('admin')
		const before = (await api.api.admin.overview.get({ headers })).data?.data
		const author = await createUser()
		await createPost({ authorId: author.id, status: 'published' })
		await createPost({ authorId: author.id, status: 'draft' })
		await createFile({ ownerId: author.id, size: 10 })
		const { status, data } = await api.api.admin.overview.get({ headers })
		const after = data?.data
		expect(status).toBe(200)
		expect((after?.users.total ?? 0) - (before?.users.total ?? 0)).toBe(1)
		expect((after?.posts.published ?? 0) - (before?.posts.published ?? 0)).toBe(1)
		expect((after?.posts.draft ?? 0) - (before?.posts.draft ?? 0)).toBe(1)
		expect((after?.files.total ?? 0) - (before?.files.total ?? 0)).toBe(1)
		expect((after?.files.totalBytes ?? 0) - (before?.files.totalBytes ?? 0)).toBe(10)
	})
})

describe('GET /api/admin/users', () => {
	it('lists users with post counts and search', async () => {
		const { headers } = await actingAs('admin')
		const name = `Searchable ${Bun.randomUUIDv7()}`
		const author = await createUser({ name })
		await createPost({ authorId: author.id })
		await createPost({ authorId: author.id })
		const { status, data } = await api.api.admin.users.get({ query: { q: name, page: 1, perPage: 20 }, headers })
		expect(status).toBe(200)
		expect(data?.data).toHaveLength(1)
		expect(data?.data[0]).toMatchObject({ id: author.id, email: author.email, postCount: 2 })
	})
})
