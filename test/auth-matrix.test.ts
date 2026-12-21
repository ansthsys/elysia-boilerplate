import { describe, expect, it } from 'bun:test'
import { runFixture } from './helpers/run-fixture'

const matrix = async (env: Record<string, string>) => {
	const result = await runFixture('auth-matrix', env)
	return result.json() as { results: Record<string, number>; docsPaths: string[] }
}

describe('auth and admin switches', () => {
	it('AUTH on, ADMIN on', async () => {
		const { results, docsPaths } = await matrix({ AUTH_ENABLED: 'true', ADMIN_ENABLED: 'true' })
		expect(results).toMatchObject({
			authOk: 200,
			adminList: 200,
			public: 200,
			memberRoute: 200,
			memberRouteAnon: 401,
			adminRouteAsAdmin: 200,
			adminRouteAsMember: 403,
			adminOverview: 200,
			auditList: 200,
		})
		expect(docsPaths.some((path) => path.includes('/api/auth/admin'))).toBe(true)
	})

	it('AUTH on, ADMIN off', async () => {
		const { results, docsPaths } = await matrix({ AUTH_ENABLED: 'true', ADMIN_ENABLED: 'false' })
		expect(results).toMatchObject({
			authOk: 200,
			adminList: 404,
			public: 200,
			memberRoute: 200,
			memberRouteAnon: 401,
			adminRouteAsAdmin: 404,
			adminRouteAsMember: 404,
			adminOverview: 404,
			auditList: 404,
		})
		expect(docsPaths.some((path) => path.includes('/api/auth/admin'))).toBe(false)
		expect(docsPaths.some((path) => path.includes('/__test/admin'))).toBe(false)
	})

	it('AUTH off', async () => {
		const { results } = await matrix({ AUTH_ENABLED: 'false' })
		expect(results).toMatchObject({
			authOk: 404,
			adminList: 404,
			public: 200,
			memberRoute: 401,
			adminRouteAsAdmin: 404,
		})
	})
})
