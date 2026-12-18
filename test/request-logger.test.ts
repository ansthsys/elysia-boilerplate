import { describe, expect, it } from 'bun:test'
import { Writable } from 'node:stream'
import pino from 'pino'
import { loggerOptions } from '#infra/logger'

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
