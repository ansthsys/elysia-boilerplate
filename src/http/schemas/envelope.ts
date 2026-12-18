import { type TSchema, t } from 'elysia'
import type { ErrorCode } from '#shared'

export const Ok = <T extends TSchema>(data: T) => t.Object({ data })

export const PaginationMetaSchema = t.Object({
	page: t.Integer({ minimum: 1 }),
	perPage: t.Integer({ minimum: 1 }),
	total: t.Integer({ minimum: 0 }),
	totalPages: t.Integer({ minimum: 0 }),
})

export const Paginated = <T extends TSchema>(item: T) => t.Object({ data: t.Array(item), meta: PaginationMetaSchema })

const statusCodes = {
	400: 'BAD_REQUEST',
	401: 'UNAUTHORIZED',
	403: 'FORBIDDEN',
	404: 'NOT_FOUND',
	409: 'CONFLICT',
	413: 'PAYLOAD_TOO_LARGE',
	415: 'UNSUPPORTED_MEDIA_TYPE',
	422: 'VALIDATION_ERROR',
	429: 'RATE_LIMITED',
	500: 'INTERNAL_ERROR',
	503: 'SERVICE_UNAVAILABLE',
} as const satisfies Record<number, ErrorCode>

type ErrorStatus = keyof typeof statusCodes

const errorBody = (code: ErrorCode) =>
	t.Object(
		{
			error: t.Object({
				code: t.Literal(code),
				message: t.String(),
				details: t.Optional(t.Array(t.Object({ path: t.String(), message: t.String() }))),
				requestId: t.Optional(t.String()),
			}),
		},
		{ $id: `Error${code}` },
	)

/** OpenAPI error responses for the given statuses; 422, 429 and 500 are always included. */
export function errorResponses<const S extends ErrorStatus[]>(...statuses: S) {
	const all = [...new Set<ErrorStatus>([...statuses, 422, 429, 500])]
	return Object.fromEntries(all.map((status) => [status, errorBody(statusCodes[status])])) as {
		[K in S[number] | 422 | 429 | 500]: ReturnType<typeof errorBody>
	}
}
