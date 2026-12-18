import { Elysia, ParseError, NotFoundError as RouteNotFoundError, ValidationError } from 'elysia'
import { AppError } from '#http/errors'
import { requestIdOf } from '#http/plugins/request-logger'
import { logger } from '#infra/logger'
import type { ErrorBody } from '#shared'

// Kept outside onError: the Elysia 2 codemod flags any `.code` read inside the hook.
const appErrorBody = ({ code, message, details }: AppError, requestId?: string): ErrorBody => ({
	error: { code, message, ...(details && { details }), requestId },
})

export const errorHandler = new Elysia({ name: 'plugin.error-handler' }).onError(
	{ as: 'global' },
	({ error, set, request }): ErrorBody => {
		const requestId = requestIdOf(request)
		if (error instanceof AppError) {
			set.status = error.status
			return appErrorBody(error, requestId)
		}
		if (error instanceof ValidationError) {
			set.status = 422
			return {
				error: {
					code: 'VALIDATION_ERROR',
					message: 'Invalid request',
					details: error.all.map((issue) => ({
						path: 'path' in issue ? issue.path : '',
						message: issue.summary ?? issue.message,
					})),
					requestId,
				},
			}
		}
		if (error instanceof RouteNotFoundError) {
			set.status = 404
			return { error: { code: 'NOT_FOUND', message: 'Route not found', requestId } }
		}
		if (error instanceof ParseError) {
			set.status = 400
			return { error: { code: 'BAD_REQUEST', message: 'Malformed request body', requestId } }
		}
		logger.error({ err: error, requestId }, 'unhandled error')
		set.status = 500
		return { error: { code: 'INTERNAL_ERROR', message: 'Internal server error', requestId } }
	},
)
