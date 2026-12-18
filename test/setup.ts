import { afterAll } from 'bun:test'
import { SQL } from 'bun'
import { env, isTest } from '#config/env'

const url = new URL(env.DATABASE_URL)
const name = url.pathname.slice(1)

if (!isTest || !name.endsWith('_test')) {
	throw new Error(`Refusing to reset "${name}": NODE_ENV must be "test" and the database name must end with "_test".`)
}
if (!/^[a-z0-9_]+$/.test(name)) {
	throw new Error(`Refusing to reset "${name}": the database name may only contain a-z, 0-9 and "_".`)
}

const admin = new SQL({ url: Object.assign(new URL(url), { pathname: '/postgres' }).toString() })
await admin.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`)
await admin.unsafe(`CREATE DATABASE "${name}"`)
await admin.close()

const { runMigrations } = await import('#infra/db/migrate')
await runMigrations()

afterAll(async () => {
	const { closeDatabase } = await import('#infra/db/client')
	await closeDatabase()
})
