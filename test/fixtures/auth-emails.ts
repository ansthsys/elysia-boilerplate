import { app } from '#app'
import { closeDatabase } from '#infra/db/client'
import { recentMails } from '#infra/mail'
import { buildUser } from '../helpers'

const post = (path: string, body: unknown) =>
	app.handle(
		new Request(`http://localhost${path}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin: 'http://localhost:5173' },
			body: JSON.stringify(body),
		}),
	)

const user = buildUser()
const signUp = await post('/api/auth/sign-up/email', user)
const subject = recentMails.at(-1)?.subject ?? null
const signIn = await post('/api/auth/sign-in/email', { email: user.email, password: user.password })

await closeDatabase()
console.log(JSON.stringify({ signUp: signUp.status, subject, signIn: signIn.status }))
