import { createSchemaFactory } from 'drizzle-typebox'
import { t } from 'elysia'

export const { createInsertSchema, createSelectSchema, createUpdateSchema } = createSchemaFactory({
	typeboxInstance: t,
})

export type { Static, TSchema } from '@sinclair/typebox'
