import { t } from 'elysia'
import { PAGINATION } from '#shared'

export const PageQuery = t.Object({
	page: t.Integer({ minimum: 1, default: 1 }),
	perPage: t.Integer({ minimum: 1, maximum: PAGINATION.maxPerPage, default: PAGINATION.defaultPerPage }),
})
