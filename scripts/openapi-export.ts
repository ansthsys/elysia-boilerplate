import { app } from '#app'

const response = await app.handle(new Request('http://localhost/docs/json'))
if (!response.ok) {
	console.error(`OpenAPI is disabled or failed (${response.status}). Run with OPENAPI_ENABLED=true.`)
	process.exit(1)
}
await Bun.write('openapi.json', `${JSON.stringify(await response.json(), null, 2)}\n`)
console.log('Wrote openapi.json')
