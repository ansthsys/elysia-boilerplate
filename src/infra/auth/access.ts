import { env } from '#config/env'
import { hasPermission, type Permissions } from '#shared'

export interface Actor {
	id: string
	role?: string | null
}

/** True when the actor's role grants the permissions; always false when the admin feature is off. */
export function can(actor: Actor, permissions: Permissions): boolean {
	return env.ADMIN_ENABLED && hasPermission(actor.role, permissions)
}
