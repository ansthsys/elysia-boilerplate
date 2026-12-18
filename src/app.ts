import { Elysia } from 'elysia'

export const app = new Elysia({ name: 'app' })

export type App = typeof app
