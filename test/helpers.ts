import { treaty } from '@elysia/eden'
import { app } from '#app'

/** Typed client bound to the app instance: no server or port needed. */
export const api = treaty(app)
