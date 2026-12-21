import { describe, expect, it } from 'bun:test'
import { app } from '#app'
import { actingAs, buildUser } from './helpers'
import { runFixture } from './helpers/run-fixture'

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
	app.handle(
		new Request(`http://localhost${path}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin: 'http://localhost:5173', ...headers },
			body: JSON.stringify(body),
		}),
	)

describe('POST /api/auth/sign-up/email', () => {
	it('signs up and signs in', async () => {
		const user = buildUser()
		expect((await post('/api/auth/sign-up/email', user)).status).toBe(200)
		const response = await post('/api/auth/sign-in/email', { email: user.email, password: user.password })
		expect(response.status).toBe(200)
		expect(response.headers.getSetCookie().length).toBeGreaterThan(0)
	})

	it('ignores a role sent at sign-up', async () => {
		const response = await post('/api/auth/sign-up/email', { ...buildUser(), role: 'admin' })
		// With the admin plugin loaded, Better Auth rejects the field; without it, the field is ignored.
		if (response.status === 200) {
			const body = (await response.json()) as { user: { role: string } }
			expect(body.user.role).toBe('member')
		} else {
			expect(response.status).toBe(400)
		}
	})
})

describe('GET /api/auth/get-session', () => {
	it('returns the session for a signed-in user', async () => {
		const { user, headers } = await actingAs()
		const response = await app.handle(new Request('http://localhost/api/auth/get-session', { headers }))
		const body = (await response.json()) as { user: { email: string; role: string } }
		expect(body.user.email).toBe(user.email)
		expect(body.user.role).toBe('member')
	})
})

describe('auth switch', () => {
	it('returns 404 envelope when auth is disabled', async () => {
		const result = (await runFixture('auth-matrix', { AUTH_ENABLED: 'false' })).json()
		expect(result.results.authOk).toBe(404)
		expect(result.results.health).toBe(200)
	})
})

describe('GET /docs/json', () => {
	it('documents auth routes in OpenAPI', async () => {
		const response = await app.handle(new Request('http://localhost/docs/json'))
		const document = (await response.json()) as { paths: Record<string, unknown> }
		expect(Object.keys(document.paths).some((path) => path.startsWith('/api/auth/sign-in'))).toBe(true)
	})
})
