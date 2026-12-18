import { app } from '#app'

const response = await app.handle(new Request('http://localhost/docs/json'))
console.log(JSON.stringify({ status: response.status }))
