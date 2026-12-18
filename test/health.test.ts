import { describe, expect, it } from 'bun:test'
import { app } from '#app'

describe('GET /health', () => {
	it('returns ok', async () => {
		const response = await app.handle(new Request('http://localhost/health'))
		expect(response.status).toBe(200)
		const body = (await response.json()) as { data: { status: string; uptimeSeconds: number } }
		expect(body.data.status).toBe('ok')
		expect(body.data.uptimeSeconds).toBeGreaterThanOrEqual(0)
	})
})
