import { t } from 'elysia'
import { Ok } from '#http/schemas/envelope'

export const HealthStatus = t.Object({
	status: t.Union([t.Literal('ok'), t.Literal('degraded')]),
	uptimeSeconds: t.Integer(),
	checks: t.Record(t.String(), t.Union([t.Literal('ok'), t.Literal('fail')])),
})
export const HealthResponse = Ok(HealthStatus)
