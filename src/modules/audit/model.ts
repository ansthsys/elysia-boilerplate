import { t } from 'elysia'
import { Paginated } from '#http/schemas/envelope'
import { PageQuery } from '#http/schemas/pagination'
import { auditLogs } from '#infra/db/schema/audit-logs'
import { createSelectSchema, type Static } from '#infra/db/typebox'

export const AuditRow = createSelectSchema(auditLogs, {
	metadata: () => t.Record(t.String(), t.Unknown()),
})

export const AuditListQuery = t.Composite([
	PageQuery,
	t.Object({
		actorId: t.Optional(t.String({ minLength: 1 })),
		resourceType: t.Optional(t.String({ minLength: 1 })),
		action: t.Optional(t.String({ minLength: 1 })),
	}),
])

export const AuditListResponse = Paginated(AuditRow)

export type AuditListQuery = Static<typeof AuditListQuery>
