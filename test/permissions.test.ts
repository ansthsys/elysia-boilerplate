import { describe, expect, it } from 'bun:test'
import { hasPermission } from '#shared'
import { runFixture } from './helpers/run-fixture'

// Uses Better Auth's core admin statements, so these tests do not depend on the removable examples.
describe('hasPermission', () => {
	it('member has no user-management permissions', () => {
		expect(hasPermission('member', { user: ['ban'] })).toBe(false)
		expect(hasPermission('member', { session: ['revoke'] })).toBe(false)
	})

	it('admin can manage users and sessions', () => {
		expect(hasPermission('admin', { user: ['ban'] })).toBe(true)
		expect(hasPermission('admin', { session: ['revoke'] })).toBe(true)
	})

	it('unknown role has no permissions', () => {
		expect(hasPermission('guest', { user: ['list'] })).toBe(false)
	})
})

describe('can', () => {
	it('can() is false for admin-only actions when ADMIN_ENABLED=false', async () => {
		expect((await runFixture('can', { ADMIN_ENABLED: 'false' })).json()).toEqual({ can: false })
		expect((await runFixture('can', { ADMIN_ENABLED: 'true' })).json()).toEqual({ can: true })
	})
})
