import { Elysia } from 'elysia'
import { rateLimit } from 'elysia-rate-limit'
import { env } from '#config/env'
import { AppError } from '#http/errors'

// Thrown instead of a prebuilt Response so the error handler sets the 429 status (seen by the access log) and adds the request id.
class RateLimitedError extends AppError {
	constructor() {
		super(429, 'RATE_LIMITED', 'Too many requests')
	}
}

export const rateLimitPlugin = new Elysia({ name: 'plugin.rate-limit' })
	// The plugin throws before writing its headers; the window length is an upper bound for the retry delay.
	.onError({ as: 'global' }, ({ error, set }) => {
		if (error instanceof RateLimitedError)
			set.headers['retry-after'] = String(Math.ceil(env.RATE_LIMIT_WINDOW_MS / 1000))
	})
	.use(
		rateLimit({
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
			errorResponse: new RateLimitedError(),
		}),
	)
