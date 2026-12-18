import { Elysia } from 'elysia'
import { authGuard } from '#http/plugins/auth-guard'
import { ok } from '#http/responses'
import { errorResponses } from '#http/schemas/envelope'
import { IdParams } from '#http/schemas/params'
import { CategoryCreate, CategoryListResponse, CategoryResponse, CategoryUpdate, NoContent } from './model'
import * as CategoryService from './service'

export const categoriesModule = new Elysia({
	name: 'module.categories',
	prefix: '/api/categories',
	detail: { tags: ['Categories'] },
})
	.use(authGuard)
	.get('/', async () => ok(await CategoryService.list()), {
		response: { 200: CategoryListResponse, ...errorResponses() },
		detail: { summary: 'List categories' },
	})
	.post('/', async ({ body, user, status }) => status(201, ok(await CategoryService.create(user, body))), {
		permission: { category: ['create'] },
		body: CategoryCreate,
		response: { 201: CategoryResponse, ...errorResponses(401, 403, 404, 409) },
		detail: { summary: 'Create a category' },
	})
	.patch('/:id', async ({ params, body, user }) => ok(await CategoryService.update(user, params.id, body)), {
		permission: { category: ['update'] },
		params: IdParams,
		body: CategoryUpdate,
		response: { 200: CategoryResponse, ...errorResponses(401, 403, 404, 409) },
		detail: { summary: 'Update a category' },
	})
	.delete(
		'/:id',
		async ({ params, user, status }) => {
			await CategoryService.remove(user, params.id)
			return status(204, undefined)
		},
		{
			permission: { category: ['delete'] },
			params: IdParams,
			response: { 204: NoContent, ...errorResponses(401, 403, 404) },
			detail: { summary: 'Delete a category' },
		},
	)
