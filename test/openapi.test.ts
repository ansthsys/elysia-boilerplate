import { describe, expect, it } from 'bun:test'
import { app } from '#app'
import { runFixture } from './helpers/run-fixture'

describe('GET /docs', () => {
	it('serves the OpenAPI document', async () => {
		const response = await app.handle(new Request('http://localhost/docs/json'))
		expect(response.status).toBe(200)
		const document = (await response.json()) as { openapi: string }
		expect(document.openapi).toStartWith('3.')
	})

	it('serves the docs UI', async () => {
		const response = await app.handle(new Request('http://localhost/docs'))
		expect(response.status).toBe(200)
		expect(response.headers.get('content-type')).toContain('text/html')
	})

	it('is disabled when OPENAPI_ENABLED=false', async () => {
		const result = (await runFixture('openapi', { OPENAPI_ENABLED: 'false' })).json()
		expect(result.status).toBe(404)
	})
})
