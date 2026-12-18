import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const categories = pgTable('categories', {
	id: uuid().primaryKey().defaultRandom(),
	name: text().notNull().unique(),
	createdAt: timestamp({ withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	updatedAt: timestamp({ withTimezone: true, mode: 'date' }).notNull().defaultNow(),
})
