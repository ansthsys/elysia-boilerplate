import { Elysia } from 'elysia'
import { app } from '#app'
import { authGuard } from '#http/plugins/auth-guard'
import { closeDatabase } from '#infra/db/client'
import { actingAs } from '../helpers'

const server = new Elysia()
	.use(app)
	.use(authGuard)
	.get('/me', ({ user }) => user.id, { auth: true })

const { user, headers } = await actingAs()
await server.handle(new Request('http://localhost/me', { headers }))
await closeDatabase()
console.log(JSON.stringify({ userId: user.id }))
