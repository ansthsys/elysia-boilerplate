const startedAt = Date.now()

export async function check() {
	const checks: Record<string, 'ok' | 'fail'> = {}
	const healthy = Object.values(checks).every((value) => value === 'ok')
	return {
		status: healthy ? ('ok' as const) : ('degraded' as const),
		uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
		checks,
	}
}
