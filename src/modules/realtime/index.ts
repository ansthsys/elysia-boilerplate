import { Elysia } from 'elysia'
import { authGuard } from '#http/plugins/auth-guard'
import * as RealtimeService from './service'

export const realtimeModule = new Elysia({ name: 'module.realtime' })
	.use(authGuard)
	.onStart(({ server }) => RealtimeService.setServer(server))
	.ws('/api/realtime', {
		auth: true,
		open(ws) {
			ws.subscribe(`user:${ws.data.user.id}`)
			ws.send({ type: 'ready' })
		},
		message(ws) {
			ws.send({ type: 'error', message: 'This channel is server-to-client only' })
		},
	})
