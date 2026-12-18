import { describe, expect, it } from 'bun:test'
import { client } from '#infra/db/client'

describe('database', () => {
	it('has the migrations table', async () => {
		const [row] = await client`SELECT to_regclass('drizzle.__drizzle_migrations') IS NOT NULL AS ok`
		expect(row.ok).toBe(true)
	})
})
