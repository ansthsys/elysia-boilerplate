import { Elysia } from 'elysia'
import { authGuard } from '#http/plugins/auth-guard'
import { paginated } from '#http/responses'
import { errorResponses } from '#http/schemas/envelope'
import { AuditListQuery, AuditListResponse } from './model'
import * as AuditService from './service'

export const auditModule = new Elysia({ name: 'module.audit', prefix: '/api/audit', detail: { tags: ['Audit'] } })
	.use(authGuard)
	.get(
		'/',
		async ({ query }) => {
			const { items, meta } = await AuditService.list(query)
			return paginated(items, meta)
		},
		{
			permission: { audit: ['read'] },
			query: AuditListQuery,
			response: { 200: AuditListResponse, ...errorResponses(401, 403, 404) },
			detail: { summary: 'List audit entries' },
		},
	)
