import { t } from 'elysia'
import { Ok, Paginated } from '#http/schemas/envelope'
import { PageQuery } from '#http/schemas/pagination'
import { posts } from '#infra/db/schema/posts'
import { createInsertSchema, createSelectSchema, type Static } from '#infra/db/typebox'

export const PostRow = createSelectSchema(posts)
const PostInsert = createInsertSchema(posts, {
	title: (schema) => t.String({ ...schema, minLength: 1, maxLength: 200 }),
	body: (schema) => t.String({ ...schema, minLength: 1, maxLength: 20_000 }),
})
export const PostStatus = t.Union([t.Literal('draft'), t.Literal('pending_review'), t.Literal('published')])

const PostFields = t.Pick(PostInsert, ['title', 'body', 'categoryId'])
export const PostCreate = t.Composite([
	PostFields,
	t.Object({ status: t.Optional(t.Union([t.Literal('draft'), t.Literal('pending_review')])) }),
])
export const PostUpdate = t.Partial(t.Composite([PostFields, t.Object({ status: PostStatus })]))

export const PostListQuery = t.Composite([
	PageQuery,
	t.Object({ q: t.Optional(t.String({ maxLength: 100 })), categoryId: t.Optional(t.String({ format: 'uuid' })) }),
])
export const MyPostsQuery = t.Composite([PageQuery, t.Object({ status: t.Optional(PostStatus) })])

export const PostResponse = Ok(PostRow)
export const PostListResponse = Paginated(PostRow)
export const NoContent = t.Undefined()

export type Post = Static<typeof PostRow>
export type PostStatus = Static<typeof PostStatus>
export type PostCreate = Static<typeof PostCreate>
export type PostUpdate = Static<typeof PostUpdate>
export type PostListQuery = Static<typeof PostListQuery>
export type MyPostsQuery = Static<typeof MyPostsQuery>
