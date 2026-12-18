import { afterAll, describe, expect, it } from 'bun:test'
import { rm } from 'node:fs/promises'
import { eq } from 'drizzle-orm'
import { env } from '#config/env'
import { db } from '#infra/db/client'
import { files } from '#infra/db/schema/files'
import { fileAt } from '#infra/storage'
import { actingAs, api, createFile, createUser } from './helpers'
import { runFixture } from './helpers/run-fixture'

// 1×1 transparent PNG.
const PNG = Uint8Array.from(
	atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='),
	(char) => char.charCodeAt(0),
)
const png = (name = 'a.png') => new File([PNG], name, { type: 'image/png' })

const keyOf = async (id: string) => (await db.select().from(files).where(eq(files.id, id)))[0]?.key ?? ''

afterAll(async () => {
	await rm(env.STORAGE_PATH, { recursive: true, force: true })
})

describe('POST /api/files', () => {
	it('uploads a png', async () => {
		const { headers } = await actingAs('member')
		const { status, data } = await api.api.files.post({ file: png() }, { headers })
		expect(status).toBe(201)
		expect(data?.data.mimeType).toBe('image/png')
		expect(await fileAt(await keyOf(data?.data.id ?? '')).exists()).toBe(true)
	})

	it('rejects a text file renamed to .png', async () => {
		const { headers } = await actingAs('member')
		const fake = new File(['not an image'], 'fake.png', { type: 'image/png' })
		const { status, error } = await api.api.files.post({ file: fake }, { headers })
		expect(status).toBe(415)
		expect(error?.value).toMatchObject({ error: { code: 'UNSUPPORTED_MEDIA_TYPE' } })
	})

	it('rejects an oversized file', async () => {
		const result = (await runFixture('files-oversize', { STORAGE_MAX_FILE_SIZE: '1k' })).json()
		expect(result).toEqual({ status: 422, code: 'VALIDATION_ERROR' })
	})

	it('returns 401 without a session', async () => {
		const { status } = await api.api.files.post({ file: png() })
		expect(status).toBe(401)
	})
})

describe('GET /api/files', () => {
	it('lists only my files', async () => {
		const { user, headers } = await actingAs('member')
		const mine = await createFile({ ownerId: user.id })
		const other = await createFile({ ownerId: (await createUser()).id })
		const { data } = await api.api.files.get({ query: { page: 1, perPage: 50 }, headers })
		const ids = data?.data.map((file) => file.id)
		expect(ids).toContain(mine.id)
		expect(ids).not.toContain(other.id)
	})
})

describe('GET /api/files/:id/download', () => {
	it('downloads my file with attachment headers', async () => {
		const { headers } = await actingAs('member')
		const { data } = await api.api.files.post({ file: png('my photo.png') }, { headers })
		const id = data?.data.id ?? ''
		const { app } = await import('#app')
		const response = await app.handle(new Request(`http://localhost/api/files/${id}/download`, { headers }))
		expect(response.status).toBe(200)
		expect(response.headers.get('content-type')).toBe('image/png')
		expect(response.headers.get('content-disposition')).toBe("attachment; filename*=UTF-8''my%20photo.png")
		expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG)
	})

	it("returns 404 for another user's file", async () => {
		const other = await createFile({ ownerId: (await createUser()).id })
		const { headers } = await actingAs('member')
		expect((await api.api.files({ id: other.id }).download.get({ headers })).status).toBe(404)
		expect((await api.api.files({ id: other.id }).get({ headers })).status).toBe(404)
	})
})

describe('DELETE /api/files/:id', () => {
	it('lets an admin delete any file', async () => {
		const file = await createFile({ ownerId: (await createUser()).id })
		const { headers } = await actingAs('admin')
		expect((await api.api.files({ id: file.id }).delete(undefined, { headers })).status).toBe(204)
	})

	it('deletes the stored bytes', async () => {
		const { user, headers } = await actingAs('member')
		const file = await createFile({ ownerId: user.id })
		expect(await fileAt(file.key).exists()).toBe(true)
		await api.api.files({ id: file.id }).delete(undefined, { headers })
		expect(await fileAt(file.key).exists()).toBe(false)
	})
})
