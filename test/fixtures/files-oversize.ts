import { app } from '#app'
import { closeDatabase } from '#infra/db/client'
import { actingAs } from '../helpers'

const { headers } = await actingAs('member')
const form = new FormData()
form.append('file', new File([new Uint8Array(2048)], 'big.png', { type: 'image/png' }))
const response = await app.handle(
	new Request('http://localhost/api/files', { method: 'POST', headers: { cookie: headers.cookie }, body: form }),
)
const body = (await response.json()) as { error?: { code: string } }
await closeDatabase()
console.log(JSON.stringify({ status: response.status, code: body.error?.code }))
