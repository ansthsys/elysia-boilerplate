# New table

## Goal

Add a PostgreSQL table with a generated migration, request and response schemas derived from the table, a factory for tests and an optional seeder. The example table is `categories`.

## Steps

### 1. Define the table

Create `src/infra/db/schema/categories.ts`:

```ts
import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const categories = pgTable('categories', {
	id: uuid().primaryKey().defaultRandom(),
	name: text().notNull().unique(),
	createdAt: timestamp({ withTimezone: true, mode: 'date' }).notNull().defaultNow(),
	updatedAt: timestamp({ withTimezone: true, mode: 'date' }).notNull().defaultNow(),
})
```

| Rule                  | Convention                                                                     |
| --------------------- | ------------------------------------------------------------------------------ |
| Table name            | plural, snake_case                                                             |
| Column names          | omitted; `casing: 'snake_case'` turns `createdAt` into `created_at`            |
| Primary key           | `uuid().primaryKey().defaultRandom()`                                          |
| Timestamps            | `createdAt` and `updatedAt` on every table, `withTimezone: true, mode: 'date'` |
| Reference to a user   | `text()` referencing `users.id` (auth ids are text)                            |
| Postgres-native types | allowed: `jsonb`, `numeric`, enums through `pgEnum`                            |

### 2. Export it

Add `export * from './categories'` to `src/infra/db/schema/index.ts`. Relations go in `src/infra/db/schema/relations.ts`.

### 3. Generate the migration

```bash
bun run db:generate --name add-categories
```

Review the SQL in `drizzle/` before committing it. Never edit or hand-write migration files; change the schema and generate again.

### 4. Apply it

```bash
bun run db:migrate
```

### 5. Derive schemas in the module's `model.ts`

```ts
export const CategoryRow = createSelectSchema(categories)

const CategoryInsert = createInsertSchema(categories, {
	name: (schema) => t.String({ ...schema, minLength: 1, maxLength: 100 }),
})
export const CategoryCreate = t.Pick(CategoryInsert, ['name'])
export const CategoryUpdate = t.Partial(CategoryCreate)
```

`createInsertSchema`, `createSelectSchema`, `createUpdateSchema` and the `Static` type come from `#infra/db/typebox`, the only file that imports `drizzle-typebox` and `@sinclair/typebox`.

| Rule                                                                                                     | Why                                                            |
| -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Refinements are functions: `(schema) => t.String({ ...schema, ... })`                                    | An object replaces the column schema and loses its constraints |
| Assign `createInsertSchema(...)` to a variable (or nest it in `t.Pick`), never spread it into `t.Object` | Spreading causes `Type instantiation is excessively deep`      |
| Whitelist create fields with `t.Pick`                                                                    | `id`, timestamps and owner columns are never client input      |
| Query numbers use `t.Integer` / `t.Number`                                                               | They coerce `"2"` to `2`                                       |

### 6. Add a factory

Create `src/infra/db/factories/categories.ts`. `build*` returns values, `create*` inserts a row:

```ts
type NewCategory = typeof categories.$inferInsert

export function buildCategory(overrides: Partial<NewCategory> = {}): NewCategory {
	return { name: `${faker.commerce.department()} ${faker.string.alphanumeric(6)}`, ...overrides }
}
```

```ts
export async function createCategory(overrides: Partial<NewCategory> = {}) {
	const [row] = await db.insert(categories).values(buildCategory(overrides)).returning()
	if (!row) throw new Error('createCategory: insert returned no row')
	return row
}
```

Imports: `faker` from `@faker-js/faker`, `db` from `#infra/db/client`, `categories` from `#infra/db/schema/categories`.

- Unique columns always get a random suffix, so tests sharing one database never collide.
- Factories live in `src/` because seeders reuse them. `@faker-js/faker` is a dev dependency and `bun run db:seed` refuses production, so the production image never loads a factory.

### 7. Add a seeder (optional)

Create `src/infra/db/seeders/categories.ts`:

```ts
export const categoriesSeeder: Seeder = {
	name: 'categories',
	async run() {
		for (const name of ['News', 'Guides', 'Releases']) await createCategory({ name })
	},
}
```

Append it to the `seeders` array in `src/infra/db/seeders/index.ts`, after the seeders it depends on.

### 8. Write tests with the factory

```ts
it('returns a category', async () => {
	const category = await createCategory()
	const { status, data } = await api.api.categories({ id: category.id }).get()
	expect(status).toBe(200)
	expect(data?.data.name).toBe(category.name)
})
```

## Verify

```bash
bun run db:generate --name add-categories   # one new SQL file in drizzle/
bun run db:migrate                          # migrations applied
bun run db:seed categories                  # seeder completed
bun run typecheck && bun test
```

## References

- [Drizzle: schema declaration](https://orm.drizzle.team/docs/sql-schema-declaration)
- [Drizzle: migrations with drizzle-kit](https://orm.drizzle.team/docs/kit-overview)
- [drizzle-typebox](https://orm.drizzle.team/docs/typebox)
- [Faker](https://fakerjs.dev/api/)
