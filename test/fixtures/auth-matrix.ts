import { Elysia } from 'elysia'
import { app } from '#app'
import { env } from '#config/env'
import { authGuard } from '#http/plugins/auth-guard'
import { closeDatabase } from '#infra/db/client'
import type { Role } from '#shared'
import { actingAs } from '../helpers'

interface Check {
	name: string
	method: string
	path: string
	as?: Role
}

const testRoutes = new Elysia({ name: 'test.auth-matrix' })
	.use(authGuard)
	.get('/__test/member', ({ user }) => ({ id: user.id }), { auth: true })
	.get('/__test/admin', ({ user }) => ({ id: user.id }), { role: 'admin' })

const server = new Elysia().use(app).use(testRoutes)

const checks: Check[] = [
	{ name: 'authOk', method: 'GET', path: '/api/auth/ok' },
	{ name: 'adminList', method: 'GET', path: '/api/auth/admin/list-users', as: 'admin' },
	{ name: 'public', method: 'GET', path: '/health' },
	{ name: 'health', method: 'GET', path: '/health' },
	{ name: 'memberRoute', method: 'GET', path: '/__test/member', as: 'member' },
	{ name: 'memberRouteAnon', method: 'GET', path: '/__test/member' },
	{ name: 'adminRouteAsAdmin', method: 'GET', path: '/__test/admin', as: 'admin' },
	{ name: 'adminRouteAsMember', method: 'GET', path: '/__test/admin', as: 'member' },
	{ name: 'adminOverview', method: 'GET', path: '/api/admin/overview', as: 'admin' },
	{ name: 'auditList', method: 'GET', path: '/api/audit', as: 'admin' },
]

const results: Record<string, number> = {}
for (const check of checks) {
	const headers = new Headers()
	if (check.as && env.AUTH_ENABLED) headers.set('cookie', (await actingAs(check.as)).headers.cookie)
	const response = await server.handle(new Request(`http://localhost${check.path}`, { method: check.method, headers }))
	results[check.name] = response.status
}

const docs = await server.handle(new Request('http://localhost/docs/json'))
const docsPaths = docs.ok ? Object.keys(((await docs.json()) as { paths: Record<string, unknown> }).paths) : []

await closeDatabase()
console.log(JSON.stringify({ results, docsPaths }))
