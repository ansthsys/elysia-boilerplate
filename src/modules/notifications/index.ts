import { Elysia } from 'elysia'
import { authGuard } from '#http/plugins/auth-guard'
import { ok, paginated } from '#http/responses'
import { errorResponses } from '#http/schemas/envelope'
import { IdParams } from '#http/schemas/params'
import { NotificationListQuery, NotificationListResponse, NotificationResponse, ReadAllResponse } from './model'
import * as NotificationService from './service'

export const notificationsModule = new Elysia({
	name: 'module.notifications',
	prefix: '/api/notifications',
	detail: { tags: ['Notifications'] },
})
	.use(authGuard)
	.get(
		'/',
		async ({ query, user }) => {
			const { items, meta } = await NotificationService.list(user, query)
			return paginated(items, meta)
		},
		{
			auth: true,
			query: NotificationListQuery,
			response: { 200: NotificationListResponse, ...errorResponses(401) },
			detail: { summary: 'List my notifications' },
		},
	)
	.post('/read-all', async ({ user }) => ok(await NotificationService.markAllRead(user)), {
		auth: true,
		response: { 200: ReadAllResponse, ...errorResponses(401) },
		detail: { summary: 'Mark all notifications as read' },
	})
	.post('/:id/read', async ({ params, user }) => ok(await NotificationService.markRead(user, params.id)), {
		auth: true,
		params: IdParams,
		response: { 200: NotificationResponse, ...errorResponses(401, 404) },
		detail: { summary: 'Mark a notification as read' },
	})
