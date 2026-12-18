import { app } from '#app'

const response = await app.handle(
	new Request('http://localhost/api/auth/sign-in/social', {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: 'http://localhost:5173' },
		body: JSON.stringify({ provider: 'github', callbackURL: '/' }),
	}),
)
const body = (await response.json().catch(() => null)) as { url?: string } | null
console.log(JSON.stringify({ status: response.status, url: body?.url ?? null }))
