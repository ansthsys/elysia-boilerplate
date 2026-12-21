import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { users } from './auth'

export const auditLogs = pgTable(
	'audit_logs',
	{
		id: uuid().primaryKey().defaultRandom(),
		actorId: text().references(() => users.id, { onDelete: 'set null' }),
		action: text().notNull(),
		resourceType: text().notNull(),
		resourceId: text().notNull(),
		metadata: jsonb().$type<Record<string, unknown>>().notNull().default({}),
		createdAt: timestamp({ withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	},
	(table) => [
		index('audit_logs_resource_idx').on(table.resourceType, table.resourceId),
		index('audit_logs_actor_idx').on(table.actorId),
		index('audit_logs_created_idx').on(table.createdAt),
	],
)
