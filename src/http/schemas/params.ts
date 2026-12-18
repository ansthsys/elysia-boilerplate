import { t } from 'elysia'

export const IdParams = t.Object({ id: t.String({ format: 'uuid' }) })
export const TextIdParams = t.Object({ id: t.String({ minLength: 1, maxLength: 255 }) })
