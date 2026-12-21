import { ConflictError, NotFoundError } from '#http/errors'
import type { Actor } from '#infra/auth/access'
import * as AuditService from '#modules/audit/service'
import type { CategoryCreate, CategoryUpdate } from './model'
import * as repository from './repository'

// Postgres reports a unique violation as SQLSTATE 23505; Bun's driver error sits in the Drizzle error's `cause`.
function isUniqueViolation(error: unknown) {
	const cause = (error as { cause?: { errno?: string } }).cause
	return cause?.errno === '23505'
}

async function withUniqueName<T>(write: () => Promise<T>) {
	try {
		return await write()
	} catch (error) {
		if (isUniqueViolation(error)) throw new ConflictError('Category name already exists')
		throw error
	}
}

export async function list() {
	return repository.list()
}

export async function get(id: string) {
	const category = await repository.findById(id)
	if (!category) throw new NotFoundError('Category')
	return category
}

export async function exists(id: string) {
	return Boolean(await repository.findById(id))
}

export async function create(actor: Actor, input: CategoryCreate) {
	if (await repository.findByName(input.name)) throw new ConflictError('Category name already exists')
	const category = await withUniqueName(() => repository.insert(input))
	if (!category) throw new Error('Insert returned no row')
	await AuditService.record(actor, 'category.created', { type: 'category', id: category.id })
	return category
}

export async function update(actor: Actor, id: string, input: CategoryUpdate) {
	const category = await get(id)
	if (input.name && input.name !== category.name && (await repository.findByName(input.name)))
		throw new ConflictError('Category name already exists')
	const updated = await withUniqueName(() => repository.update(id, input))
	if (!updated) throw new NotFoundError('Category')
	await AuditService.record(actor, 'category.updated', { type: 'category', id }, { fields: Object.keys(input) })
	return updated
}

export async function remove(actor: Actor, id: string) {
	await get(id)
	await repository.remove(id)
	await AuditService.record(actor, 'category.deleted', { type: 'category', id })
}
