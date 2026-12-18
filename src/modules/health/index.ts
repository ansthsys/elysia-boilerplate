import { Elysia } from 'elysia'
import { ok } from '#http/responses'
import { errorResponses } from '#http/schemas/envelope'
import { HealthResponse } from './model'
import * as HealthService from './service'

export const healthModule = new Elysia({ name: 'module.health', detail: { tags: ['Health'] } }).get(
	'/health',
	async ({ status }) => {
		const result = await HealthService.check()
		return result.status === 'ok' ? ok(result) : status(503, ok(result))
	},
	{ response: { 200: HealthResponse, 503: HealthResponse, ...errorResponses() }, detail: { summary: 'Health check' } },
)
