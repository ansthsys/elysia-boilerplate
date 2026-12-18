import { Elysia } from 'elysia'
import { errorHandler } from '#http/plugins/error-handler'

export const app = new Elysia({ name: 'app' }).use(errorHandler)

export type App = typeof app
