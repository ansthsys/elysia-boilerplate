import { app } from '#app'
import { env } from '#config/env'
import { closeDatabase } from '#infra/db/client'
import type { Role } from '#shared'
import { actingAs } from '../helpers'

interface Check {
	name: string
	method: string
	path: string
	as?: Role
}

const checks: Check[] = [
	{ name: 'authOk', method: 'GET', path: '/api/auth/ok' },
	{ name: 'health', method: 'GET', path: '/health' },
]

const results: Record<string, number> = {}
for (const check of checks) {
	const headers = new Headers()
	if (check.as && env.AUTH_ENABLED) headers.set('cookie', (await actingAs(check.as)).headers.cookie)
	const response = await app.handle(new Request(`http://localhost${check.path}`, { method: check.method, headers }))
	results[check.name] = response.status
}

const docs = await app.handle(new Request('http://localhost/docs/json'))
const docsPaths = docs.ok ? Object.keys(((await docs.json()) as { paths: Record<string, unknown> }).paths) : []

await closeDatabase()
console.log(JSON.stringify({ results, docsPaths }))
