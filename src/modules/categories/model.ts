import { t } from 'elysia'
import { Ok } from '#http/schemas/envelope'
import { categories } from '#infra/db/schema/categories'
import { createInsertSchema, createSelectSchema, type Static } from '#infra/db/typebox'

export const CategoryRow = createSelectSchema(categories)

export const CategoryCreate = t.Pick(
	createInsertSchema(categories, {
		name: (schema) => t.String({ ...schema, minLength: 1, maxLength: 80 }),
	}),
	['name'],
)
export const CategoryUpdate = t.Partial(CategoryCreate)

export const CategoryResponse = Ok(CategoryRow)
export const CategoryListResponse = Ok(t.Array(CategoryRow))
export const NoContent = t.Undefined()

export type Category = Static<typeof CategoryRow>
export type CategoryCreate = Static<typeof CategoryCreate>
export type CategoryUpdate = Static<typeof CategoryUpdate>
