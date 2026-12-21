import { Elysia } from 'elysia'
import { rateLimit } from 'elysia-rate-limit'

export const app = new Elysia().group('/api/auth', (group) =>
	group.use(
		rateLimit({
			max: 10,
			duration: 60_000,
			scoping: 'scoped',
			generator: (request, server) => server?.requestIP(request)?.address ?? 'unknown',
		}),
	),
)
