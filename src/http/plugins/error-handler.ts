import { Elysia, ParseError, NotFoundError as RouteNotFoundError, ValidationError } from 'elysia'
import { AppError } from '#http/errors'
import type { ErrorBody } from '#shared'

// Kept outside onError: the Elysia 2 codemod flags any `.code` read inside the hook.
const appErrorBody = ({ code, message, details }: AppError): ErrorBody => ({
	error: { code, message, ...(details && { details }) },
})

export const errorHandler = new Elysia({ name: 'plugin.error-handler' }).onError(
	{ as: 'global' },
	({ error, set }): ErrorBody => {
		if (error instanceof AppError) {
			set.status = error.status
			return appErrorBody(error)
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
				},
			}
		}
		if (error instanceof RouteNotFoundError) {
			set.status = 404
			return { error: { code: 'NOT_FOUND', message: 'Route not found' } }
		}
		if (error instanceof ParseError) {
			set.status = 400
			return { error: { code: 'BAD_REQUEST', message: 'Malformed request body' } }
		}
		set.status = 500
		return { error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } }
	},
)
