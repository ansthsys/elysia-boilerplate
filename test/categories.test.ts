import { describe, expect, it } from 'bun:test'
import { actingAs, api, createCategory, createPost, createUser } from './helpers'

describe('GET /api/categories', () => {
	it('lists categories publicly', async () => {
		const category = await createCategory()
		const { status, data } = await api.api.categories.get()
		expect(status).toBe(200)
		expect(data?.data.map((item) => item.id)).toContain(category.id)
	})
})

describe('POST /api/categories', () => {
	it('creates a category as admin', async () => {
		const { headers } = await actingAs('admin')
		const name = `Created ${Bun.randomUUIDv7()}`
		const { status, data } = await api.api.categories.post({ name }, { headers })
		expect(status).toBe(201)
		expect(data?.data.name).toBe(name)
	})

	it('returns 403 for a member creating a category', async () => {
		const { headers } = await actingAs('member')
		const { status } = await api.api.categories.post({ name: `Member ${Bun.randomUUIDv7()}` }, { headers })
		expect(status).toBe(403)
	})

	it('returns 409 for a duplicate name', async () => {
		const { headers } = await actingAs('admin')
		const category = await createCategory()
		const { status, error } = await api.api.categories.post({ name: category.name }, { headers })
		expect(status).toBe(409)
		expect(error?.value).toMatchObject({ error: { code: 'CONFLICT' } })
	})

	it('returns 422 for an empty name', async () => {
		const { headers } = await actingAs('admin')
		const { status, error } = await api.api.categories.post({ name: '' }, { headers })
		expect(status).toBe(422)
		expect(error?.value).toMatchObject({ error: { code: 'VALIDATION_ERROR', details: [{ path: '/name' }] } })
	})
})

describe('DELETE /api/categories/:id', () => {
	it('deletes a category and keeps its posts', async () => {
		const { headers } = await actingAs('admin')
		const author = await createUser()
		const category = await createCategory()
		const post = await createPost({ authorId: author.id, categoryId: category.id, status: 'published' })
		const { status } = await api.api.categories({ id: category.id }).delete(undefined, { headers })
		expect(status).toBe(204)
		const { data } = await api.api.posts({ id: post.id }).get()
		expect(data?.data.categoryId).toBeNull()
	})
})
