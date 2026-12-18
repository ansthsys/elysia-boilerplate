import type { Actor } from '#infra/auth/access'
import { logger } from '#infra/logger'
import { pageMeta } from '#shared'
import type { AuditListQuery } from './model'
import * as repository from './repository'

/**
 * Records an action after it succeeded, e.g. `record(actor, 'post.updated', { type: 'post', id }, { fields: ['title'] })`.
 * A failure is logged and never fails the request. Metadata must not contain secrets or full bodies.
 */
export async function record(
	actor: Actor | null,
	action: string,
	resource: { type: string; id: string },
	metadata: Record<string, unknown> = {},
) {
	try {
		await repository.insert({
			actorId: actor?.id ?? null,
			action,
			resourceType: resource.type,
			resourceId: resource.id,
			metadata,
		})
	} catch (error) {
		logger.warn({ err: error, action, resourceType: resource.type }, 'audit entry not recorded')
	}
}

export async function list(query: AuditListQuery) {
	const { rows, total } = await repository.list(query)
	return { items: rows, meta: pageMeta(query, total) }
}
