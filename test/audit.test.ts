import { describe, expect, it } from 'bun:test'
import { actingAs, api, createPost } from './helpers'

const query = { page: 1, perPage: 50 }

describe('audit log', () => {
	it('records post updates with changed fields', async () => {
		const { user, headers } = await actingAs('member')
		const post = await createPost({ authorId: user.id })
		await api.api.posts({ id: post.id }).patch({ title: 'Changed' }, { headers })
		const { headers: adminHeaders } = await actingAs('admin')
		const { data } = await api.api.audit.get({
			query: { ...query, resourceType: 'post', action: 'post.updated' },
			headers: adminHeaders,
		})
		const entry = data?.data.find((item) => item.resourceId === post.id)
		expect(entry).toMatchObject({ actorId: user.id, metadata: { fields: ['title'] } })
	})

	it('records category creation', async () => {
		const { user, headers } = await actingAs('admin')
		const { data: created } = await api.api.categories.post({ name: `Audited ${Bun.randomUUIDv7()}` }, { headers })
		const { data } = await api.api.audit.get({ query: { ...query, action: 'category.created' }, headers })
		expect(data?.data.find((item) => item.resourceId === created?.data.id)).toMatchObject({ actorId: user.id })
	})

	it('lists audit entries for admins with filters', async () => {
		const { user, headers } = await actingAs('admin')
		await api.api.categories.post({ name: `Filtered ${Bun.randomUUIDv7()}` }, { headers })
		const { status, data } = await api.api.audit.get({ query: { ...query, actorId: user.id }, headers })
		expect(status).toBe(200)
		expect(data?.data.length).toBeGreaterThan(0)
		expect(data?.data.every((item) => item.actorId === user.id)).toBe(true)
	})

	it('returns 403 for members', async () => {
		const { headers } = await actingAs('member')
		expect((await api.api.audit.get({ query, headers })).status).toBe(403)
	})
})
