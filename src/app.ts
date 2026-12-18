import { Elysia } from 'elysia'
import { errorHandler } from '#http/plugins/error-handler'
import { requestLogger } from '#http/plugins/request-logger'

export const app = new Elysia({ name: 'app' }).use(requestLogger).use(errorHandler)

export type App = typeof app
