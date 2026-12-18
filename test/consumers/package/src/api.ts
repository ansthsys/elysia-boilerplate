import { treaty } from '@elysia/eden'
import type { App } from 'elysia-boilerplate/client'

const api = treaty<App>('localhost:3000')

const { data } = await api.health.get()
export const status: 'ok' | 'degraded' | undefined = data?.data.status
