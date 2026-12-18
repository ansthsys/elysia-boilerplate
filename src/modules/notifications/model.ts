import { t } from 'elysia'
import { Ok, PaginationMetaSchema } from '#http/schemas/envelope'
import { PageQuery } from '#http/schemas/pagination'
import { notifications } from '#infra/db/schema/notifications'
import { createSelectSchema, type Static } from '#infra/db/typebox'

export const NotificationRow = createSelectSchema(notifications)

export const NotificationListQuery = t.Composite([PageQuery, t.Object({ unread: t.Optional(t.Boolean()) })])

export const NotificationResponse = Ok(NotificationRow)
export const NotificationListResponse = t.Object({
	data: t.Array(NotificationRow),
	meta: t.Composite([PaginationMetaSchema, t.Object({ unread: t.Integer({ minimum: 0 }) })]),
})
export const ReadAllResponse = Ok(t.Object({ updated: t.Integer({ minimum: 0 }) }))

export interface NotifyInput {
	type: string
	title: string
	body: string
	url?: string
	email?: boolean
}

export type Notification = Static<typeof NotificationRow>
export type NotificationListQuery = Static<typeof NotificationListQuery>
