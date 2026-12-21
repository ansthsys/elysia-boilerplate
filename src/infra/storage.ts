import { join, normalize } from 'node:path'
import { S3Client } from 'bun'
import { env } from '#config/env'

export const s3 = env.S3_BUCKET
	? new S3Client({
			bucket: env.S3_BUCKET,
			region: env.S3_REGION,
			endpoint: env.S3_ENDPOINT,
			accessKeyId: env.S3_ACCESS_KEY_ID,
			secretAccessKey: env.S3_SECRET_ACCESS_KEY,
		})
	: null

const KEY = /^[A-Za-z0-9][A-Za-z0-9/_.-]{0,511}$/

export function assertKey(key: string) {
	if (!KEY.test(key) || key.includes('..') || normalize(key) !== key) throw new Error(`Invalid storage key: ${key}`)
}

/** The stored file for a key: a Bun file in STORAGE_PATH, or an S3 object when S3_BUCKET is set. */
export function fileAt(key: string) {
	assertKey(key)
	return s3 ? s3.file(key) : Bun.file(join(env.STORAGE_PATH, key))
}

export async function writeFile(key: string, data: Blob | ArrayBuffer | Uint8Array | string) {
	return Bun.write(fileAt(key), data)
}

export async function deleteFile(key: string) {
	const file = fileAt(key)
	if (await file.exists()) await file.delete()
}

/** A temporary download URL for S3 objects; `null` for local storage (stream through a route instead). */
export function presignedUrl(key: string, expiresIn = 300) {
	assertKey(key)
	return s3 ? s3.file(key).presign({ expiresIn }) : null
}
