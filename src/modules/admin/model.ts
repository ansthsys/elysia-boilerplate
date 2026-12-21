import { t } from 'elysia'
import { Ok, Paginated } from '#http/schemas/envelope'
import { PageQuery } from '#http/schemas/pagination'
import type { Static } from '#infra/db/typebox'

export const AdminOverview = t.Object({
	users: t.Object({ total: t.Integer(), admins: t.Integer(), banned: t.Integer() }),
	posts: t.Object({ draft: t.Integer(), pending_review: t.Integer(), published: t.Integer() }),
	files: t.Object({ total: t.Integer(), totalBytes: t.Integer() }),
})

export const AdminUser = t.Object({
	id: t.String(),
	name: t.String(),
	email: t.String(),
	role: t.Union([t.String(), t.Null()]),
	banned: t.Union([t.Boolean(), t.Null()]),
	createdAt: t.Date(),
	postCount: t.Integer(),
})

export const AdminUserListQuery = t.Composite([PageQuery, t.Object({ q: t.Optional(t.String({ maxLength: 100 })) })])

export const AdminOverviewResponse = Ok(AdminOverview)
export const AdminUserListResponse = Paginated(AdminUser)

export type AdminUserListQuery = Static<typeof AdminUserListQuery>
