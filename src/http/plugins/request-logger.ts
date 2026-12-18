import { Elysia } from 'elysia'
import { logger } from '#infra/logger'

const REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/
const requests = new WeakMap<Request, { id: string; startedAt: number; userId?: string }>()

/** Request id for the current request; also sent as the `X-Request-Id` response header. */
export const requestIdOf = (request: Request) => requests.get(request)?.id

export function setRequestUser(request: Request, userId: string) {
	const entry = requests.get(request)
	if (entry) entry.userId = userId
}

export const requestLogger = new Elysia({ name: 'plugin.request-logger' })
	.onRequest(({ request, set }) => {
		const incoming = request.headers.get('x-request-id')
		const id = incoming && REQUEST_ID.test(incoming) ? incoming : Bun.randomUUIDv7()
		requests.set(request, { id, startedAt: performance.now() })
		set.headers['x-request-id'] = id
	})
	.onAfterResponse({ as: 'global' }, ({ request, set, route }) => {
		const entry = requests.get(request)
		logger.info(
			{
				requestId: entry?.id,
				method: request.method,
				route: route ?? null,
				path: new URL(request.url).pathname,
				status: typeof set.status === 'number' ? set.status : 200,
				durationMs: entry ? Math.round(performance.now() - entry.startedAt) : undefined,
				userId: entry?.userId,
			},
			'request completed',
		)
	})
