import { describe, expect, it } from 'bun:test'
import { Elysia, t } from 'elysia'
import { ForbiddenError, UnprocessableError } from '#http/errors'
import { errorHandler } from '#http/plugins/error-handler'
import type { ErrorBody } from '#shared'

const app = new Elysia()
	.use(errorHandler)
	.get('/forbidden', () => {
		throw new ForbiddenError()
	})
	.get('/field', () => {
		throw UnprocessableError.field('categoryId', 'Category does not exist')
	})
	.get('/boom', () => {
		throw new Error('db password leaked')
	})
	.post('/posts', ({ body }) => body, { body: t.Object({ title: t.String({ minLength: 1 }) }) })

const request = (path: string, init?: RequestInit) => app.handle(new Request(`http://localhost${path}`, init))

const postJson = (body: string) =>
	request('/posts', { method: 'POST', headers: { 'content-type': 'application/json' }, body })

describe('errorHandler', () => {
	it('maps AppError subclasses to their status and code', async () => {
		const response = await request('/forbidden')
		expect(response.status).toBe(403)
		expect(await response.json()).toEqual({
			error: { code: 'FORBIDDEN', message: 'You do not have permission to perform this action' },
		})
	})

	it('includes details for UnprocessableError.field', async () => {
		const response = await request('/field')
		expect(response.status).toBe(422)
		expect(await response.json()).toMatchObject({
			error: { code: 'VALIDATION_ERROR', details: [{ path: '/categoryId', message: 'Category does not exist' }] },
		})
	})

	it('maps validation failures to 422 with details', async () => {
		const response = await postJson(JSON.stringify({ title: '' }))
		expect(response.status).toBe(422)
		const body = (await response.json()) as ErrorBody
		expect(body.error.code).toBe('VALIDATION_ERROR')
		expect(body.error.details?.[0]?.path).toBe('/title')
	})

	it('maps malformed JSON to 400', async () => {
		const response = await postJson('{bad')
		expect(response.status).toBe(400)
		expect(await response.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } })
	})

	it('returns 404 envelope for unknown routes', async () => {
		const response = await request('/nope')
		expect(response.status).toBe(404)
		expect(await response.json()).toEqual({ error: { code: 'NOT_FOUND', message: 'Route not found' } })
	})

	it('hides internal errors', async () => {
		const response = await request('/boom')
		expect(response.status).toBe(500)
		const text = await response.text()
		expect(JSON.parse(text)).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
		expect(text).not.toContain('leaked')
	})
})
