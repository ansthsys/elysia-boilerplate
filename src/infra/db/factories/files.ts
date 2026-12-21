import { faker } from '@faker-js/faker'
import { db } from '#infra/db/client'
import { files } from '#infra/db/schema/files'
import { writeFile } from '#infra/storage'

type NewFile = typeof files.$inferInsert

export function buildFile(overrides: Partial<NewFile> & { ownerId: string }): NewFile {
	if (!overrides?.ownerId) throw new Error('buildFile: ownerId is required (create a user first)')
	const id = crypto.randomUUID()
	const name = `${faker.system.fileName({ extensionCount: 0 })}.txt`
	return {
		id,
		key: `files/${overrides.ownerId}/${id}/${name}`,
		originalName: name,
		mimeType: 'text/plain',
		size: 5,
		...overrides,
	}
}

/** Inserts a file row and writes placeholder bytes at its key. */
export async function createFile(overrides: Partial<NewFile> & { ownerId: string }) {
	const file = buildFile(overrides)
	await writeFile(file.key, 'hello')
	const [row] = await db.insert(files).values(file).returning()
	if (!row) throw new Error('createFile: insert returned no row')
	return row
}
