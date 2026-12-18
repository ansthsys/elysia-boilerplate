import { Elysia, fileType } from 'elysia'
import { authGuard } from '#http/plugins/auth-guard'
import { ok, paginated } from '#http/responses'
import { errorResponses } from '#http/schemas/envelope'
import { IdParams } from '#http/schemas/params'
import { ALLOWED_FILE_TYPES, FileListQuery, FileListResponse, FileResponse, FileUpload, NoContent } from './model'
import * as FileService from './service'

export const filesModule = new Elysia({ name: 'module.files', prefix: '/api/files', detail: { tags: ['Files'] } })
	.use(authGuard)
	.post(
		'/',
		async ({ body, user, status }) => {
			await fileType(body.file, [...ALLOWED_FILE_TYPES])
			return status(201, ok(await FileService.upload(user, body.file)))
		},
		{
			auth: true,
			body: FileUpload,
			response: { 201: FileResponse, ...errorResponses(401, 415) },
			detail: { summary: 'Upload a file' },
		},
	)
	.get(
		'/',
		async ({ query, user }) => {
			const { items, meta } = await FileService.list(user, query)
			return paginated(items, meta)
		},
		{
			auth: true,
			query: FileListQuery,
			response: { 200: FileListResponse, ...errorResponses(401) },
			detail: { summary: 'List my files' },
		},
	)
	.get('/:id', async ({ params, user }) => ok(await FileService.get(user, params.id)), {
		auth: true,
		params: IdParams,
		response: { 200: FileResponse, ...errorResponses(401, 404) },
		detail: { summary: 'Get file metadata' },
	})
	.get(
		'/:id/download',
		async ({ params, user, redirect }) => {
			const download = await FileService.download(user, params.id)
			if (download.url) return redirect(download.url, 302)
			return new Response(download.body, { headers: download.headers })
		},
		{
			auth: true,
			params: IdParams,
			response: errorResponses(401, 404),
			detail: { summary: 'Download a file' },
		},
	)
	.delete(
		'/:id',
		async ({ params, user, status }) => {
			await FileService.remove(user, params.id)
			return status(204, undefined)
		},
		{
			auth: true,
			params: IdParams,
			response: { 204: NoContent, ...errorResponses(401, 404) },
			detail: { summary: 'Delete a file' },
		},
	)
