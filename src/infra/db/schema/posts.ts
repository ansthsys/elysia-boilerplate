import { index, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { users } from './auth'
import { categories } from './categories'

export const postStatus = pgEnum('post_status', ['draft', 'pending_review', 'published'])

export const posts = pgTable(
	'posts',
	{
		id: uuid().primaryKey().defaultRandom(),
		authorId: text()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		categoryId: uuid().references(() => categories.id, { onDelete: 'set null' }),
		title: text().notNull(),
		body: text().notNull(),
		status: postStatus().notNull().default('draft'),
		publishedAt: timestamp({ withTimezone: true, mode: 'date' }),
		createdAt: timestamp({ withTimezone: true, mode: 'date' }).notNull().defaultNow(),
		updatedAt: timestamp({ withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	},
	(table) => [index('posts_author_idx').on(table.authorId), index('posts_status_idx').on(table.status)],
)
