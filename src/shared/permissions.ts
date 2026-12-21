import { createAccessControl } from 'better-auth/plugins/access'
import { adminAc, defaultStatements } from 'better-auth/plugins/admin/access'

export const statements = {
	...defaultStatements,
	post: ['create', 'update', 'delete'],
	category: ['create', 'update', 'delete'],
	file: ['delete'],
	audit: ['read'],
} as const

export const ac = createAccessControl(statements)

export const roles = {
	member: ac.newRole({ post: ['create'] }),
	admin: ac.newRole({
		...adminAc.statements,
		post: ['create', 'update', 'delete'],
		category: ['create', 'update', 'delete'],
		file: ['delete'],
		audit: ['read'],
	}),
}

export type Role = keyof typeof roles
export type Permissions = Parameters<(typeof roles)['admin']['authorize']>[0]
export const DEFAULT_ROLE: Role = 'member'

export function hasPermission(role: string | null | undefined, permissions: Permissions): boolean {
	const definition = roles[(role ?? DEFAULT_ROLE) as Role]
	return definition ? definition.authorize(permissions).success : false
}
