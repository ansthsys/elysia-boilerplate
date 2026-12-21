import type { ErrorCode } from '#shared'

export interface ErrorDetail {
	path: string
	message: string
}

export class AppError extends Error {
	constructor(
		readonly status: number,
		readonly code: ErrorCode,
		message: string,
		readonly details?: ErrorDetail[],
	) {
		super(message)
		this.name = new.target.name
	}
}

export class BadRequestError extends AppError {
	constructor(message = 'Bad request', details?: ErrorDetail[]) {
		super(400, 'BAD_REQUEST', message, details)
	}
}
export class UnauthorizedError extends AppError {
	constructor(message = 'Authentication required') {
		super(401, 'UNAUTHORIZED', message)
	}
}
export class ForbiddenError extends AppError {
	constructor(message = 'You do not have permission to perform this action') {
		super(403, 'FORBIDDEN', message)
	}
}
export class NotFoundError extends AppError {
	constructor(resource = 'Resource') {
		super(404, 'NOT_FOUND', `${resource} not found`)
	}
}
export class ConflictError extends AppError {
	constructor(message = 'Conflict') {
		super(409, 'CONFLICT', message)
	}
}
export class PayloadTooLargeError extends AppError {
	constructor(message = 'Payload too large') {
		super(413, 'PAYLOAD_TOO_LARGE', message)
	}
}
export class UnsupportedMediaTypeError extends AppError {
	constructor(message = 'Unsupported media type') {
		super(415, 'UNSUPPORTED_MEDIA_TYPE', message)
	}
}
export class ServiceUnavailableError extends AppError {
	constructor(message = 'Service unavailable') {
		super(503, 'SERVICE_UNAVAILABLE', message)
	}
}

export class UnprocessableError extends AppError {
	constructor(message = 'Invalid request', details?: ErrorDetail[]) {
		super(422, 'VALIDATION_ERROR', message, details)
	}

	static field(path: string, message: string) {
		return new UnprocessableError('Invalid request', [{ path: `/${path}`, message }])
	}
}
