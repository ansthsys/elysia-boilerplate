import { describe, expect, it } from 'bun:test'
import { app } from '#app'

describe('app', () => {
	it('returns 404 for an unknown route', async () => {
		const response = await app.handle(new Request('http://localhost/unknown'))
		expect(response.status).toBe(404)
		expect(await response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } })
	})
})
