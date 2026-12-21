import { env } from '#config/env'
import { NotFoundError } from '#http/errors'
import type { Actor } from '#infra/auth/access'
import { logger } from '#infra/logger'
import { queueMail } from '#jobs/send-mail'
import { notification } from '#mail/notification'
import * as RealtimeService from '#modules/realtime/service'
import { pageMeta } from '#shared'
import type { NotificationListQuery, NotifyInput } from './model'
import * as repository from './repository'

/** Records an in-app notification and, with `email: true`, queues an email to the user. */
export async function notify(userId: string, input: NotifyInput) {
	const row = await repository.insert({
		userId,
		type: input.type,
		title: input.title,
		body: input.body,
		url: input.url,
	})
	if (!row) throw new Error('Insert returned no row')
	// Example: realtime (docs/examples/realtime.md)
	RealtimeService.publishToUser(userId, { type: 'notification', data: row })
	if (input.email) {
		// The in-app notification is the record; a queue that is not running must not fail the caller's action.
		try {
			const email = await repository.findUserEmail(userId)
			if (email) await queueMail(email, notification({ appName: env.APP_NAME, ...input }))
		} catch (error) {
			logger.warn({ err: error, notificationId: row.id }, 'notification email not queued')
		}
	}
	return row
}

export async function list(actor: Actor, query: NotificationListQuery) {
	const [{ rows, total }, unread] = await Promise.all([
		repository.list(actor.id, query),
		repository.countUnread(actor.id),
	])
	return { items: rows, meta: { ...pageMeta(query, total), unread } }
}

export async function markRead(actor: Actor, id: string) {
	const existing = await repository.findById(id)
	if (!existing || existing.userId !== actor.id) throw new NotFoundError('Notification')
	const row = await repository.markRead(id)
	if (!row) throw new NotFoundError('Notification')
	return row
}

export async function markAllRead(actor: Actor) {
	return { updated: await repository.markAllRead(actor.id) }
}
