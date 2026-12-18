import { openapi } from '@elysia/openapi'
import { Elysia } from 'elysia'
import { env, isProduction } from '#config/env'
import { auth } from '#infra/auth/index'
import pkg from '../../../package.json'

type Documentation = NonNullable<NonNullable<Parameters<typeof openapi>[0]>['documentation']>

// Better Auth routes are mounted through one wildcard handler, so their operations come from Better Auth's own schema.
async function authDocumentation(): Promise<{ paths: Record<string, object>; schemas: Record<string, object> }> {
	if (!env.AUTH_ENABLED) return { paths: {}, schemas: {} }
	const schema = await auth.api.generateOpenAPISchema()
	const paths = Object.fromEntries(
		Object.entries(schema.paths).map(([path, item]) => [
			`/api/auth${path}`,
			Object.fromEntries(
				Object.entries(item).map(([method, operation]) => [method, { ...operation, tags: ['Better Auth'] }]),
			),
		]),
	)
	return { paths, schemas: schema.components?.schemas ?? {} }
}

const authDocs = env.OPENAPI_ENABLED ? await authDocumentation() : undefined

export const openapiPlugin = authDocs
	? openapi({
			path: '/docs',
			// Better Auth emits OpenAPI 3.0 objects; the plugin types them as 3.1. The shapes used here are compatible.
			documentation: {
				info: { title: env.APP_NAME, version: pkg.version },
				paths: authDocs.paths,
				components: {
					schemas: authDocs.schemas,
					securitySchemes: {
						sessionCookie: {
							type: 'apiKey',
							in: 'cookie',
							name: isProduction ? '__Secure-better-auth.session_token' : 'better-auth.session_token',
						},
						...(env.API_KEYS_ENABLED && { apiKey: { type: 'apiKey', in: 'header', name: 'X-Api-Key' } }),
					},
				},
			} as Documentation,
		})
	: new Elysia({ name: 'plugin.openapi-disabled' })
