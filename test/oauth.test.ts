import { describe, expect, it } from 'bun:test'
import { runFixture } from './helpers/run-fixture'

describe('GitHub OAuth', () => {
	it('rejects a half-configured provider', async () => {
		const result = (await runFixture('env', { GITHUB_CLIENT_ID: 'x', GITHUB_CLIENT_SECRET: '' })).json()
		expect(result.ok).toBe(false)
		expect(result.message).toContain('must be set together')
	})

	it('starts the GitHub flow when configured', async () => {
		const result = (await runFixture('oauth', { GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 'secret' })).json()
		expect(result.status).toBe(200)
		expect(result.url).toStartWith('https://github.com/login/oauth/authorize')
	})

	it('rejects GitHub when not configured', async () => {
		const result = (await runFixture('oauth', { GITHUB_CLIENT_ID: '', GITHUB_CLIENT_SECRET: '' })).json()
		expect(result.status).toBeGreaterThanOrEqual(400)
	})
})
