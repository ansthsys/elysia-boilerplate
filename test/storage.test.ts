import { afterAll, describe, expect, it } from 'bun:test'
import { rm } from 'node:fs/promises'
import { env } from '#config/env'
import { deleteFile, fileAt, presignedUrl, writeFile } from '#infra/storage'
import { runFixture } from './helpers/run-fixture'

describe('local storage', () => {
	afterAll(async () => {
		await rm(env.STORAGE_PATH, { recursive: true, force: true })
	})

	it('writes, reads and deletes a local file', async () => {
		const key = `tests/${Bun.randomUUIDv7()}/a.txt`
		await writeFile(key, 'hello')
		expect(await fileAt(key).text()).toBe('hello')
		await deleteFile(key)
		expect(await fileAt(key).exists()).toBe(false)
	})

	it('creates nested folders', async () => {
		const key = `tests/${Bun.randomUUIDv7()}/deep/nested/b.txt`
		await writeFile(key, 'nested')
		expect(await fileAt(key).text()).toBe('nested')
	})

	it('rejects unsafe keys', () => {
		for (const key of ['../etc/passwd', '/abs', 'a/../../b', '']) expect(() => fileAt(key)).toThrow()
	})

	it('has no presigned URL locally', () => {
		expect(presignedUrl('x.txt')).toBeNull()
	})
})

const s3Endpoint = process.env.S3_TEST_ENDPOINT

describe.skipIf(!s3Endpoint)('S3 storage', () => {
	const run = async () =>
		(
			await runFixture('storage-s3', {
				S3_BUCKET: 'test-bucket',
				S3_ENDPOINT: s3Endpoint,
				S3_ACCESS_KEY_ID: 'minioadmin',
				S3_SECRET_ACCESS_KEY: 'minioadmin',
				S3_REGION: 'us-east-1',
			})
		).json() as { read: string; downloaded: { status: number; text: string } | null; existsAfterDelete: boolean }

	it('writes, reads and deletes an S3 object', async () => {
		const result = await run()
		expect(result.read).toBe('hello s3')
		expect(result.existsAfterDelete).toBe(false)
	})

	it('creates a presigned URL that downloads the object', async () => {
		const result = await run()
		expect(result.downloaded).toEqual({ status: 200, text: 'hello s3' })
	})
})
