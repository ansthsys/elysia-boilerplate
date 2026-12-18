import { rateLimit } from 'elysia-rate-limit'
import { env } from '#config/env'

export const rateLimitPlugin = rateLimit({
	max: env.RATE_LIMIT_MAX,
	duration: env.RATE_LIMIT_WINDOW_MS,
	scoping: 'global',
	skip: () => !env.RATE_LIMIT_ENABLED,
	generator: (request, server) => {
		if (env.TRUST_PROXY) {
			const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
			if (forwarded) return forwarded
		}
		return server?.requestIP(request)?.address ?? 'unknown'
	},
	errorResponse: new Response(JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'Too many requests' } }), {
		status: 429,
		headers: { 'content-type': 'application/json' },
	}),
})
