import { describe, expect, it } from 'bun:test'
import { app } from '#app'

describe('security headers', () => {
	it('sets security headers', async () => {
		const response = await app.handle(new Request('http://localhost/unknown'))
		expect(response.headers.get('x-content-type-options')).toBe('nosniff')
		expect(response.headers.get('x-frame-options')).toBe('DENY')
	})
})
