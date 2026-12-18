import { describe, expect, it } from 'bun:test'
import { app } from '#app'
import { runFixture } from './helpers/run-fixture'

describe('security headers', () => {
	it('sets security headers', async () => {
		const response = await app.handle(new Request('http://localhost/unknown'))
		expect(response.headers.get('x-content-type-options')).toBe('nosniff')
		expect(response.headers.get('x-frame-options')).toBe('DENY')
	})
})

const preflight = (origin: string) =>
	app.handle(
		new Request('http://localhost/', {
			method: 'OPTIONS',
			headers: { origin, 'access-control-request-method': 'GET' },
		}),
	)

describe('cors', () => {
	it('allows a configured origin with credentials', async () => {
		const response = await preflight('http://localhost:5173')
		expect(response.headers.get('access-control-allow-origin')).toBe('http://localhost:5173')
		expect(response.headers.get('access-control-allow-credentials')).toBe('true')
	})

	it('does not allow an unknown origin', async () => {
		const response = await preflight('https://evil.test')
		expect(response.headers.get('access-control-allow-origin')).not.toBe('https://evil.test')
	})

	it('rejects a wildcard CORS origin', async () => {
		const result = (await runFixture('env', { CORS_ORIGINS: '*' })).json()
		expect(result.ok).toBe(false)
		expect(result.message).toContain('CORS_ORIGINS')
	})
})
