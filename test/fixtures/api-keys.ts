import { Elysia } from 'elysia'
import { app } from '#app'
import { env } from '#config/env'
import { authGuard } from '#http/plugins/auth-guard'
import { auth } from '#infra/auth/index'
import { closeDatabase } from '#infra/db/client'
import { createUser } from '#infra/db/factories/users'

const server = new Elysia()
	.use(app)
	.use(authGuard)
	.get('/__test/member', ({ user }) => ({ id: user.id }), { auth: true })

// A key created in an earlier run (with API keys on) is passed in to check that it is ignored when they are off.
let key = env.API_KEYS_ENABLED ? undefined : process.env.TEST_API_KEY
if (!key) {
	const user = await createUser()
	key = (await auth.api.createApiKey({ body: { userId: user.id } })).key
}

const call = async (headers: Record<string, string>) =>
	(await server.handle(new Request('http://localhost/__test/member', { headers }))).status

const result = {
	key,
	valid: await call({ 'x-api-key': key }),
	invalid: await call({ 'x-api-key': 'not-a-real-key' }),
	none: await call({}),
	repeated: [] as number[],
}
for (let i = 0; i < 11; i++) result.repeated.push(await call({ 'x-api-key': key }))

await closeDatabase()
console.log(JSON.stringify(result))
