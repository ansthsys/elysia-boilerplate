import { integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { users } from './auth'

export const files = pgTable('files', {
	id: uuid().primaryKey().defaultRandom(),
	ownerId: text()
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	key: text().notNull().unique(),
	originalName: text().notNull(),
	mimeType: text().notNull(),
	size: integer().notNull(),
	createdAt: timestamp({ withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	updatedAt: timestamp({ withTimezone: true, mode: 'date' }).notNull().defaultNow(),
})
