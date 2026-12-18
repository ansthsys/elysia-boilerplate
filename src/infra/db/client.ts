import { SQL } from 'bun'
import { drizzle } from 'drizzle-orm/bun-sql'
import { env } from '#config/env'
import * as schema from './schema'

export const client = new SQL(env.DATABASE_URL)
export const db = drizzle({ client, schema, casing: 'snake_case' })

export async function closeDatabase() {
	await client.close()
}
