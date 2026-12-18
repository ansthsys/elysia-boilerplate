import { openapi } from '@elysia/openapi'
import { Elysia } from 'elysia'
import { env } from '#config/env'
import pkg from '../../../package.json'

export const openapiPlugin = env.OPENAPI_ENABLED
	? openapi({
			path: '/docs',
			documentation: {
				info: { title: env.APP_NAME, version: pkg.version },
				components: {
					securitySchemes: {
						sessionCookie: { type: 'apiKey', in: 'cookie', name: 'better-auth.session_token' },
					},
				},
			},
		})
	: new Elysia({ name: 'plugin.openapi-disabled' })
