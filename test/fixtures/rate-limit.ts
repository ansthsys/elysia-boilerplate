import { Elysia } from 'elysia'
import { app } from '#app'

const server = new Elysia().use(app).get('/ping', () => 'pong')

const statuses: number[] = []
let body: unknown = null
for (const ip of ['10.0.0.1', '10.0.0.2', '10.0.0.1']) {
	const response = await server.handle(new Request('http://localhost/ping', { headers: { 'x-forwarded-for': ip } }))
	statuses.push(response.status)
	const text = await response.text()
	body = response.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text
}
console.log(JSON.stringify({ statuses, body }))
