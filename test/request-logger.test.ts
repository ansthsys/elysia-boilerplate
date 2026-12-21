import { describe, expect, it } from 'bun:test'
import { Writable } from 'node:stream'
import { Elysia } from 'elysia'
import pino from 'pino'
import { ForbiddenError } from '#http/errors'
import { errorHandler } from '#http/plugins/error-handler'
import { requestLogger } from '#http/plugins/request-logger'
import { loggerOptions } from '#infra/logger'
import type { ErrorBody } from '#shared'
import { runFixture } from './helpers/run-fixture'

describe('logger', () => {
	it('redacts secrets', () => {
		let output = ''
		const stream = new Writable({
			write(chunk, _encoding, callback) {
				output += chunk.toString()
				callback()
			},
		})
		const logger = pino({ ...loggerOptions, level: 'info' }, stream)
		logger.info({ headers: { authorization: 'Bearer x' }, password: 'p' }, 'request')
		expect(output).toContain('[REDACTED]')
		expect(output).not.toContain('Bearer x')
	})
})

const app = new Elysia()
	.use(requestLogger)
	.use(errorHandler)
	.get('/ok', () => 'ok')
	.get('/forbidden', () => {
		throw new ForbiddenError()
	})

const get = (path: string, headers?: Record<string, string>) =>
	app.handle(new Request(`http://localhost${path}`, { headers }))

describe('requestLogger', () => {
	it('generates a request id', async () => {
		const response = await get('/ok')
		expect(response.headers.get('x-request-id')).toMatch(
			/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
		)
	})

	it('reuses a valid incoming request id', async () => {
		const response = await get('/ok', { 'x-request-id': 'abc-123' })
		expect(response.headers.get('x-request-id')).toBe('abc-123')
	})

	it('replaces an invalid incoming request id', async () => {
		const response = await get('/ok', { 'x-request-id': 'bad id!' })
		const id = response.headers.get('x-request-id')
		expect(id).not.toBe('bad id!')
		expect(id).toMatch(/^[0-9a-f-]{36}$/)
	})

	it('adds the request id to error bodies', async () => {
		const response = await get('/forbidden')
		const body = (await response.json()) as ErrorBody
		expect(response.status).toBe(403)
		expect(body.error.requestId).toBe(response.headers.get('x-request-id') ?? '')
	})
})

describe('access log', () => {
	it('logs the user id', async () => {
		const result = await runFixture('request-user', { LOG_LEVEL: 'info' })
		const { userId } = result.json()
		const accessLine = result.stdout
			.split('\n')
			.filter((line) => line.startsWith('{"level"'))
			.map((line) => JSON.parse(line) as { msg: string; path?: string; userId?: string })
			.find((entry) => entry.msg === 'request completed' && entry.path === '/me')
		expect(accessLine?.userId).toBe(userId)
	})
})
