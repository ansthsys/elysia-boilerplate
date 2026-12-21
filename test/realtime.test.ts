import { afterAll, beforeAll, describe, expect, it } from 'bun:test'
import { app } from '#app'
import * as NotificationService from '#modules/notifications/service'
import { actingAs } from './helpers'

let url = ''

beforeAll(() => {
	app.listen(0)
	url = `ws://localhost:${app.server?.port}/api/realtime`
})

// Closing active sockets keeps a failed test from leaving the server, and the suite, hanging.
afterAll(async () => {
	await app.stop(true)
})

function connect(headers?: Record<string, string>) {
	const socket = new WebSocket(url, { headers } as unknown as string[])
	const messages: { type: string; data?: { type: string } }[] = []
	socket.addEventListener('message', (event) => messages.push(JSON.parse(String(event.data))))
	return { socket, messages }
}

async function until<T>(find: () => T | undefined, timeoutMs = 2000) {
	const deadline = Date.now() + timeoutMs
	while (Date.now() < deadline) {
		const found = find()
		if (found) return found
		await Bun.sleep(20)
	}
	return undefined
}

describe('WS /api/realtime', () => {
	it('rejects unauthenticated connections', async () => {
		const { socket } = connect()
		let closed = false
		socket.addEventListener('close', () => {
			closed = true
		})
		socket.addEventListener('error', () => {
			closed = true
		})
		expect(await until(() => closed || undefined)).toBe(true)
	})

	it('receives a ready event with a session', async () => {
		const { headers } = await actingAs('member')
		const { socket, messages } = connect({ cookie: headers.cookie })
		expect(await until(() => messages[0])).toEqual({ type: 'ready' })
		socket.close()
	})

	it('pushes a notification', async () => {
		const { user, headers } = await actingAs('member')
		const { socket, messages } = connect({ cookie: headers.cookie })
		await until(() => messages.find((message) => message.type === 'ready'))
		await NotificationService.notify(user.id, { type: 'test.push', title: 'Live', body: 'b' })
		const pushed = await until(() => messages.find((message) => message.type === 'notification'))
		expect(pushed?.data?.type).toBe('test.push')
		socket.close()
	})
})
