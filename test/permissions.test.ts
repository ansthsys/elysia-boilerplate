import { describe, expect, it } from 'bun:test'
import { hasPermission } from '#shared'
import { runFixture } from './helpers/run-fixture'

describe('hasPermission', () => {
	it('member can create posts but not delete any post', () => {
		expect(hasPermission('member', { post: ['create'] })).toBe(true)
		expect(hasPermission('member', { post: ['delete'] })).toBe(false)
	})

	it('admin can delete any post and read audit', () => {
		expect(hasPermission('admin', { post: ['delete'] })).toBe(true)
		expect(hasPermission('admin', { audit: ['read'] })).toBe(true)
	})

	it('unknown role has no permissions', () => {
		expect(hasPermission('guest', { post: ['create'] })).toBe(false)
	})
})

describe('can', () => {
	it('can() is false for admin-only actions when ADMIN_ENABLED=false', async () => {
		expect((await runFixture('can', { ADMIN_ENABLED: 'false' })).json()).toEqual({ can: false })
		expect((await runFixture('can', { ADMIN_ENABLED: 'true' })).json()).toEqual({ can: true })
	})
})
