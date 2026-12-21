import { client } from '#infra/db/client'

const startedAt = Date.now()

export async function check() {
	const checks: Record<string, 'ok' | 'fail'> = {}
	// One query does not justify a repository file; the database is pinged from the service directly.
	checks.database = await client`SELECT 1`.then(
		() => 'ok' as const,
		() => 'fail' as const,
	)
	const healthy = Object.values(checks).every((value) => value === 'ok')
	return {
		status: healthy ? ('ok' as const) : ('degraded' as const),
		uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
		checks,
	}
}
