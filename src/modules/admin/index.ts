import { Elysia } from 'elysia'
import { authGuard } from '#http/plugins/auth-guard'
import { ok, paginated } from '#http/responses'
import { errorResponses } from '#http/schemas/envelope'
import { AdminOverviewResponse, AdminUserListQuery, AdminUserListResponse } from './model'
import * as AdminService from './service'

export const adminModule = new Elysia({ name: 'module.admin', prefix: '/api/admin', detail: { tags: ['Admin'] } })
	.use(authGuard)
	.get('/overview', async () => ok(await AdminService.overview()), {
		role: 'admin',
		response: { 200: AdminOverviewResponse, ...errorResponses(401, 403, 404) },
		detail: { summary: 'Admin overview' },
	})
	.get(
		'/users',
		async ({ query }) => {
			const { items, meta } = await AdminService.listUsers(query)
			return paginated(items, meta)
		},
		{
			role: 'admin',
			query: AdminUserListQuery,
			response: { 200: AdminUserListResponse, ...errorResponses(401, 403, 404) },
			detail: { summary: 'List users with post counts' },
		},
	)
