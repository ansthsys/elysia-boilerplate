import { Elysia } from 'elysia'
import { authGuard, optionalUser } from '#http/plugins/auth-guard'
import { ok, paginated } from '#http/responses'
import { errorResponses } from '#http/schemas/envelope'
import { IdParams } from '#http/schemas/params'
import { MyPostsQuery, NoContent, PostCreate, PostListQuery, PostListResponse, PostResponse, PostUpdate } from './model'
import * as PostService from './service'

export const postsModule = new Elysia({ name: 'module.posts', prefix: '/api/posts', detail: { tags: ['Posts'] } })
	.use(authGuard)
	.get(
		'/',
		async ({ query }) => {
			const { items, meta } = await PostService.listPublished(query)
			return paginated(items, meta)
		},
		{
			query: PostListQuery,
			response: { 200: PostListResponse, ...errorResponses() },
			detail: { summary: 'List published posts' },
		},
	)
	.get(
		'/mine',
		async ({ query, user }) => {
			const { items, meta } = await PostService.listMine(user, query)
			return paginated(items, meta)
		},
		{
			auth: true,
			query: MyPostsQuery,
			response: { 200: PostListResponse, ...errorResponses(401) },
			detail: { summary: "List the caller's posts" },
		},
	)
	.get(
		'/:id',
		async ({ params, request }) => ok(await PostService.getVisible(params.id, () => optionalUser(request))),
		{
			params: IdParams,
			response: { 200: PostResponse, ...errorResponses(404) },
			detail: { summary: 'Get a post' },
		},
	)
	.post('/', async ({ body, user, status }) => status(201, ok(await PostService.create(user, body))), {
		auth: true,
		body: PostCreate,
		response: { 201: PostResponse, ...errorResponses(401) },
		detail: { summary: 'Create a post' },
	})
	.patch('/:id', async ({ params, body, user }) => ok(await PostService.update(user, params.id, body)), {
		auth: true,
		params: IdParams,
		body: PostUpdate,
		response: { 200: PostResponse, ...errorResponses(401, 403, 404) },
		detail: { summary: 'Update a post' },
	})
	.delete(
		'/:id',
		async ({ params, user, status }) => {
			await PostService.remove(user, params.id)
			return status(204, undefined)
		},
		{
			auth: true,
			params: IdParams,
			response: { 204: NoContent, ...errorResponses(401, 403, 404) },
			detail: { summary: 'Delete a post' },
		},
	)
	.post('/:id/publish', async ({ params, user }) => ok(await PostService.publish(user, params.id)), {
		permission: { post: ['update'] },
		params: IdParams,
		response: { 200: PostResponse, ...errorResponses(401, 403, 404, 409) },
		detail: { summary: 'Publish a post' },
	})
