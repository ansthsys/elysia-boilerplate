import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { users } from './auth'

export const notifications = pgTable(
	'notifications',
	{
		id: uuid().primaryKey().defaultRandom(),
		userId: text()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		type: text().notNull(),
		title: text().notNull(),
		body: text().notNull(),
		url: text(),
		readAt: timestamp({ withTimezone: true, mode: 'date' }),
		createdAt: timestamp({ withTimezone: true, mode: 'date' }).notNull().defaultNow(),
		updatedAt: timestamp({ withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	},
	(table) => [index('notifications_user_read_idx').on(table.userId, table.readAt)],
)
