import { describe, expect, it } from 'bun:test'
import { runFixture } from './helpers/run-fixture'

describe('env', () => {
	it('loads defaults', async () => {
		const result = (await runFixture('env', {})).json()
		expect(result.ok).toBe(true)
		expect(result.env.PORT).toBe(3000)
		expect(result.env.HOST).toBe('0.0.0.0')
	})

	it('rejects a non-numeric PORT', async () => {
		const result = (await runFixture('env', { PORT: 'abc' })).json()
		expect(result.ok).toBe(false)
		expect(result.message).toContain('PORT must be an integer')
	})

	it('requires https APP_URL in production', async () => {
		const result = (await runFixture('env', { NODE_ENV: 'production', APP_URL: 'http://x.test' })).json()
		expect(result.ok).toBe(false)
		expect(result.message).toContain('APP_URL must use https:// in production')
	})

	it('reports every error at once', async () => {
		const result = (await runFixture('env', { PORT: 'abc', NODE_ENV: 'staging' })).json()
		expect(result.ok).toBe(false)
		expect(result.message).toContain('PORT must be an integer')
		expect(result.message).toContain('NODE_ENV must be one of')
	})
})
