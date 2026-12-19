import type { Server } from 'bun'

let server: Server<unknown> | null = null

export function setServer(instance: Server<unknown> | null) {
	server = instance
}

/** Sends an event to every socket of the user on this process; a no-op without a running server. */
export function publishToUser(userId: string, event: { type: string; data?: unknown }) {
	server?.publish(`user:${userId}`, JSON.stringify(event))
}
