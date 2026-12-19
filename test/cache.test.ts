import { describe, expect, it } from 'bun:test'
import { api, createPost, createUser } from './helpers'
import { runFixture } from './helpers/run-fixture'

interface CacheResult {
	first: string[]
	second: string[]
	third: string[]
	title: string
	durationMs: number
}

const run = async (redisUrl: string) => (await runFixture('cache', { REDIS_URL: redisUrl })).json() as CacheResult
async function redisListening() {
	try {
		const socket = await Bun.connect({ hostname: 'localhost', port: 6379, socket: { data() {} } })
		socket.end()
		return true
	} catch {
		return false
	}
}

// CI always runs a Redis service; locally the Redis cases run when `docker compose --profile redis up -d` is up.
const redisAvailable = Boolean(process.env.CI) || (await redisListening())

describe.skipIf(!redisAvailable)('posts list cache (Redis)', () => {
	it('serves the second list call from cache', async () => {
		const result = await run('redis://localhost:6379')
		expect(result.first).toEqual([result.title])
		expect(result.second).toEqual([result.title])
	})

	it('invalidates after a write', async () => {
		const result = await run('redis://localhost:6379')
		expect(result.third).toEqual([`${result.title} edited`])
	})
})

describe('posts list cache', () => {
	it('works without Redis', async () => {
		const author = await createUser()
		const title = `nocache-${Bun.randomUUIDv7()}`
		await createPost({ authorId: author.id, title, status: 'published' })
		const { data } = await api.api.posts.get({ query: { q: title, page: 1, perPage: 20 } })
		expect(data?.data.map((post) => post.title)).toEqual([title])
	})

	it('falls back when Redis is down', async () => {
		const result = await run('redis://localhost:1')
		expect(result.first).toEqual([result.title])
		expect(result.second).toEqual([`${result.title} direct`])
		expect(result.third).toEqual([`${result.title} edited`])
		expect(result.durationMs).toBeLessThan(3000)
	})
})
