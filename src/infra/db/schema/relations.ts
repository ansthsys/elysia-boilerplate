import { relations } from 'drizzle-orm'
import { users } from './auth'
import { categories } from './categories'
import { posts } from './posts'

export const postsRelations = relations(posts, ({ one }) => ({
	author: one(users, { fields: [posts.authorId], references: [users.id] }),
	category: one(categories, { fields: [posts.categoryId], references: [categories.id] }),
}))

export const categoriesRelations = relations(categories, ({ many }) => ({
	posts: many(posts),
}))
