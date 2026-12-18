import { Elysia } from 'elysia'
import { isProduction } from '#config/env'

export const securityHeaders = new Elysia({ name: 'plugin.security-headers' }).onRequest(({ set }) => {
	set.headers['x-content-type-options'] = 'nosniff'
	set.headers['x-frame-options'] = 'DENY'
	set.headers['referrer-policy'] = 'no-referrer'
	set.headers['cross-origin-opener-policy'] = 'same-origin'
	set.headers['cross-origin-resource-policy'] = 'same-site'
	if (isProduction) set.headers['strict-transport-security'] = 'max-age=31536000; includeSubDomains'
})
