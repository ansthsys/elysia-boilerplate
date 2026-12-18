import { describe, expect, it } from 'bun:test'
import { app } from '#app'
import { env } from '#config/env'

describe('GET /health', () => {
	it('returns ok', async () => {
		const response = await app.handle(new Request('http://localhost/health'))
		expect(response.status).toBe(200)
		const body = (await response.json()) as {
			data: { status: string; uptimeSeconds: number; checks: Record<string, string> }
		}
		expect(body.data.status).toBe('ok')
		expect(body.data.uptimeSeconds).toBeGreaterThanOrEqual(0)
		expect(body.data.checks.database).toBe('ok')
	})
})

describe('GET /', () => {
	it('returns app info at the root', async () => {
		const response = await app.handle(new Request('http://localhost/'))
		expect(response.status).toBe(200)
		const body = (await response.json()) as { data: { name: string } }
		expect(body.data.name).toBe(env.APP_NAME)
	})
})
