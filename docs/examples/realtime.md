# Realtime

An authenticated WebSocket on Bun: the connection is authorized with the session cookie, each user joins a personal topic, and new notifications are pushed to their open sockets. It is an example: remove it with the [removal recipe](../recipes/remove-an-example.md#realtime).

| Demonstrates                        | Where                                                                     |
| ----------------------------------- | ------------------------------------------------------------------------- |
| `.ws()` with the `auth: true` macro | `src/modules/realtime/index.ts`                                           |
| Per-user topics with Bun pub/sub    | `ws.subscribe('user:<id>')`, `server.publish(...)`                        |
| Pushing from another module         | `RealtimeService.publishToUser()`, called by `NotificationService.notify` |

The module has only `index.ts` and `service.ts`: it has no data, so there is no model or repository.

## How it works

```mermaid
sequenceDiagram
  participant B as Browser
  participant W as WS /api/realtime
  participant N as NotificationService
  B->>W: upgrade (session cookie)
  W-->>B: {"type":"ready"}
  N->>W: publishToUser(userId, event)
  W-->>B: {"type":"notification","data":{...}}
```

The `auth: true` macro runs before the upgrade: without a valid session the upgrade is refused with 401 and no socket opens. `onStart` hands the Bun server to the service; `publishToUser` is a no-op without a server (tests through `app.handle`, Vercel).

## Configuration

No environment variables.

## Protocol

| Item      | Value                                                         |
| --------- | ------------------------------------------------------------- |
| URL       | `ws://<host>/api/realtime` (`wss://` behind TLS)              |
| Auth      | the session cookie (or `X-Api-Key` when API keys are enabled) |
| Direction | server to client only; client messages get an `error` event   |

| Event          | Payload                                     | When                       |
| -------------- | ------------------------------------------- | -------------------------- |
| `ready`        | `{ "type": "ready" }`                       | right after connecting     |
| `notification` | `{ "type": "notification", "data": <row> }` | a notification was created |
| `error`        | `{ "type": "error", "message": "..." }`     | the client sent a message  |

**Change**

In the browser the cookie is sent automatically when the page and the API are on the same site (see [Auth → Troubleshooting](../guides/auth.md#troubleshooting) for cross-site setups):

```ts
const socket = new WebSocket('ws://localhost:3000/api/realtime')
socket.addEventListener('message', (event) => {
	const message = JSON.parse(event.data)
	if (message.type === 'notification') showBadge(message.data)
})
```

Publish from any service:

```ts
import * as RealtimeService from '#modules/realtime/service'

RealtimeService.publishToUser(userId, { type: 'order.shipped', data: { orderId } })
```

**Verify**

```bash
bun test test/realtime.test.ts
```

**Gotchas**

- Bun's `publish` reaches sockets on the same process only. With several instances, see [Scaling](#scaling).
- WebSockets need a long-running Bun process. They do not work on Vercel functions.

## Endpoints

| Method    | Path            | Guard        | Success                             | Errors                   |
| --------- | --------------- | ------------ | ----------------------------------- | ------------------------ |
| WebSocket | `/api/realtime` | `auth: true` | `101` upgrade, then a `ready` event | `401` before the upgrade |

## Scaling

Relay events through Redis pub/sub so every instance publishes to its own sockets (uses the client from the cache example):

```ts
const subscriber = await redis.duplicate()
await subscriber.subscribe('realtime', (message) => {
	const { userId, event } = JSON.parse(message)
	server?.publish(`user:${userId}`, JSON.stringify(event))
})
// publishToUser then calls: redis.publish('realtime', JSON.stringify({ userId, event }))
```

## Server-Sent Events (alternative)

For one-way updates, SSE needs no upgrade and works through more proxies:

```ts
import { sse } from 'elysia'

.get('/api/events', async function* ({ user }) {
	yield sse({ event: 'ready', data: { userId: user.id } })
}, { auth: true, detail: { summary: 'Event stream' } })
```

SSE also needs a long-running process for long-lived streams.

## Removing

Follow [Remove an example → Realtime](../recipes/remove-an-example.md#realtime).

## Troubleshooting

| Symptom                             | Cause                                            | Fix                                                                         |
| ----------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------- |
| The socket closes immediately       | No session cookie on the upgrade request         | Sign in first; same-site page and API; `credentials` on the sign-in request |
| No events with several instances    | The notification was created on another instance | Relay through Redis pub/sub                                                 |
| Works locally, fails behind a proxy | The proxy does not forward the `Upgrade` header  | Enable WebSocket proxying (nginx: `proxy_set_header Upgrade $http_upgrade`) |

## References

- [Elysia: WebSocket](https://elysiajs.com/patterns/websocket)
- [Bun: WebSockets](https://bun.com/docs/runtime/http/websockets)
- [Elysia: Server-Sent Events](https://elysiajs.com/essential/handler#server-sent-events-sse)
