import { describe, expect, it } from 'bun:test'
import { runFixture } from './helpers/run-fixture'

interface KeyResult {
	key: string
	valid: number
	invalid: number
	none: number
	repeated: number[]
}

describe('API keys', () => {
	it('accepts a valid API key on auth routes', async () => {
		const result = (await runFixture('api-keys', { API_KEYS_ENABLED: 'true' })).json() as KeyResult
		expect(result.valid).toBe(200)
		expect(result.none).toBe(401)
	})

	it('does not cap requests per key', async () => {
		const result = (await runFixture('api-keys', { API_KEYS_ENABLED: 'true' })).json() as KeyResult
		expect(result.repeated.every((status) => status === 200)).toBe(true)
	})

	it('rejects an invalid API key', async () => {
		const result = (await runFixture('api-keys', { API_KEYS_ENABLED: 'true' })).json() as KeyResult
		expect(result.invalid).toBe(401)
	})

	it('ignores API keys when disabled', async () => {
		const enabled = (await runFixture('api-keys', { API_KEYS_ENABLED: 'true' })).json() as KeyResult
		const disabled = (
			await runFixture('api-keys', { API_KEYS_ENABLED: 'false', TEST_API_KEY: enabled.key })
		).json() as KeyResult
		expect(disabled.key).toBe(enabled.key)
		expect(disabled.valid).toBe(401)
	})
})
