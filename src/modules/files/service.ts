import { fileTypeFromBlob } from 'file-type'
import { NotFoundError } from '#http/errors'
import { type Actor, can } from '#infra/auth/access'
import { logger } from '#infra/logger'
import { deleteFile, fileAt, presignedUrl, writeFile } from '#infra/storage'
import { pageMeta } from '#shared'
import type { FileListQuery, StoredFile } from './model'
import * as repository from './repository'

const metadata = ({ key: _key, ...file }: StoredFile) => file

const safeName = (name: string) =>
	name
		.normalize('NFKD')
		.replace(/[^A-Za-z0-9._-]/g, '_')
		.slice(-100) || 'file'

async function findVisible(actor: Actor, id: string) {
	const file = await repository.findById(id)
	// Other users' files answer 404, so their existence does not leak.
	if (!file || (file.ownerId !== actor.id && !can(actor, { file: ['delete'] }))) throw new NotFoundError('File')
	return file
}

/** Stores the bytes first, then the row; the bytes are removed again if the row cannot be written. */
export async function upload(actor: Actor, file: File) {
	const id = crypto.randomUUID()
	const key = `files/${actor.id}/${id}/${safeName(file.name)}`
	const detected = await fileTypeFromBlob(file)
	await writeFile(key, file)
	try {
		const row = await repository.insert({
			id,
			ownerId: actor.id,
			key,
			originalName: file.name,
			mimeType: detected?.mime ?? file.type,
			size: file.size,
		})
		if (!row) throw new Error('Insert returned no row')
		return metadata(row)
	} catch (error) {
		await deleteFile(key)
		throw error
	}
}

export async function list(actor: Actor, query: FileListQuery) {
	const { rows, total } = await repository.listByOwner(actor.id, query)
	return { items: rows.map(metadata), meta: pageMeta(query, total) }
}

export async function get(actor: Actor, id: string) {
	return metadata(await findVisible(actor, id))
}

/** A presigned URL for S3, or the local file with its download headers. */
export async function download(actor: Actor, id: string) {
	const file = await findVisible(actor, id)
	const url = presignedUrl(file.key, 300)
	if (url) return { url } as const
	return {
		body: fileAt(file.key),
		headers: {
			'content-type': file.mimeType,
			'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
		},
	} as const
}

/** Deletes the row first; an orphaned object is better than a row pointing to missing bytes. */
export async function remove(actor: Actor, id: string) {
	const file = await findVisible(actor, id)
	await repository.remove(id)
	try {
		await deleteFile(file.key)
	} catch (error) {
		logger.warn({ err: error, fileId: id }, 'stored bytes could not be deleted')
	}
}

export async function stats() {
	return repository.stats()
}
