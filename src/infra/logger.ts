import pino, { type LoggerOptions } from 'pino'
import { env, isProduction } from '#config/env'
import pkg from '../../package.json'

export const loggerOptions: LoggerOptions = {
	level: env.LOG_LEVEL,
	base: { service: pkg.name, version: pkg.version, env: env.NODE_ENV },
	timestamp: pino.stdTimeFunctions.isoTime,
	redact: {
		paths: [
			'password',
			'*.password',
			'token',
			'*.token',
			'secret',
			'*.secret',
			'apiKey',
			'*.apiKey',
			'headers.authorization',
			'headers.cookie',
			'*.headers.authorization',
			'*.headers.cookie',
			'headers["x-api-key"]',
			'*.headers["x-api-key"]',
		],
		censor: '[REDACTED]',
	},
	...(isProduction || env.NODE_ENV === 'test'
		? {}
		: { transport: { target: 'pino-pretty', options: { singleLine: true } } }),
}

export const logger = pino(loggerOptions)
