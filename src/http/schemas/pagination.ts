import { t } from 'elysia'
import { PAGINATION } from '#shared'

// Optional so typed clients may omit them; validation still fills the defaults, and pageWindow() repeats them for the static type.
export const PageQuery = t.Object({
	page: t.Optional(t.Integer({ minimum: 1, default: 1 })),
	perPage: t.Optional(t.Integer({ minimum: 1, maximum: PAGINATION.maxPerPage, default: PAGINATION.defaultPerPage })),
})
