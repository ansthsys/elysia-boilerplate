import { eq } from 'drizzle-orm'
import { closeDatabase, db } from '#infra/db/client'
import { createPost } from '#infra/db/factories/posts'
import { createUser } from '#infra/db/factories/users'
import { posts } from '#infra/db/schema/posts'
import { redis } from '#infra/redis'
import * as PostService from '#modules/posts/service'

const title = `cache-${Bun.randomUUIDv7()}`
const query = { q: title, page: 1, perPage: 20 }
const titles = async () => (await PostService.listPublished(query)).items.map((post) => post.title)

const author = await createUser()
const post = await createPost({ authorId: author.id, title, status: 'published' })

const started = performance.now()
const first = await titles()
// Changed behind the service's back: only a cached list still shows the old title.
await db
	.update(posts)
	.set({ title: `${title} direct` })
	.where(eq(posts.id, post.id))
const second = await titles()
await PostService.update(author, post.id, { title: `${title} edited` })
const third = await titles()
const durationMs = Math.round(performance.now() - started)

redis?.close()
await closeDatabase()
console.log(JSON.stringify({ first, second, third, title, durationMs }))
