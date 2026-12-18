import { describe, expect, it } from 'bun:test'
import { Elysia } from 'elysia'
import { authGuard } from '#http/plugins/auth-guard'
import { errorHandler } from '#http/plugins/error-handler'
import { actingAs } from './helpers'

const app = new Elysia()
	.use(errorHandler)
	.use(authGuard)
	.get('/me', ({ user }) => ({ id: user.id }), { auth: true })
	.get('/admin', ({ user }) => ({ id: user.id }), { role: 'admin' })
	.get('/can-delete', ({ user }) => ({ id: user.id }), { permission: { post: ['delete'] } })

const get = (path: string, headers?: { cookie: string }) =>
	app.handle(new Request(`http://localhost${path}`, { headers }))

describe('auth guard', () => {
	it('auth: returns 401 without a session', async () => {
		expect((await get('/me')).status).toBe(401)
	})

	it('auth: returns the user for a member', async () => {
		const { user, headers } = await actingAs('member')
		const response = await get('/me', headers)
		expect(response.status).toBe(200)
		expect(await response.json()).toEqual({ id: user.id })
	})

	it('role: returns 403 for a member', async () => {
		const { headers } = await actingAs('member')
		expect((await get('/admin', headers)).status).toBe(403)
	})

	it('role: allows an admin', async () => {
		const { headers } = await actingAs('admin')
		expect((await get('/admin', headers)).status).toBe(200)
	})

	it('permission: returns 403 for a member', async () => {
		const { headers } = await actingAs('member')
		expect((await get('/can-delete', headers)).status).toBe(403)
	})

	it('permission: allows an admin', async () => {
		const { headers } = await actingAs('admin')
		expect((await get('/can-delete', headers)).status).toBe(200)
	})
})
