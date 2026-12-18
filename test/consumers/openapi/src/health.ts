import type { paths } from './api'

type HealthOk = paths['/health']['get']['responses']['200']['content']['application/json']

export async function healthStatus(): Promise<'ok' | 'degraded' | undefined> {
	const response = await fetch('http://localhost:3000/health')
	const body = (await response.json()) as HealthOk
	return body.data.status
}
