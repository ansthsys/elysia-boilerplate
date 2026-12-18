import { afterAll, beforeAll, describe, expect, it } from 'bun:test'
import { recentMails } from '#infra/mail'
import { startJobs, stopJobs } from '#jobs/index'
import * as NotificationService from '#modules/notifications/service'
import { actingAs, api, createPost, createUser } from './helpers'

// Queued work is polled for up to 15 s; the test timeout must outlast that window (Bun's default is 5 s).
const POLL_TIMEOUT_MS = 20_000

beforeAll(async () => {
	await startJobs({ runWorkers: true, pollingIntervalSeconds: 0.5 })
})

afterAll(async () => {
	await stopJobs()
})

const query = { page: 1, perPage: 50 }

describe('GET /api/notifications', () => {
	it('lists my notifications with unread count', async () => {
		const { user, headers } = await actingAs('member')
		await NotificationService.notify(user.id, { type: 'test', title: 'One', body: 'b' })
		await NotificationService.notify(user.id, { type: 'test', title: 'Two', body: 'b' })
		const { status, data } = await api.api.notifications.get({ query, headers })
		expect(status).toBe(200)
		expect(data?.data.map((item) => item.title)).toEqual(['Two', 'One'])
		expect(data?.meta.unread).toBe(2)
	})
})

describe('POST /api/notifications/:id/read', () => {
	it('marks one as read', async () => {
		const { user, headers } = await actingAs('member')
		const first = await NotificationService.notify(user.id, { type: 'test', title: 'One', body: 'b' })
		await NotificationService.notify(user.id, { type: 'test', title: 'Two', body: 'b' })
		const { status, data } = await api.api.notifications({ id: first.id }).read.post(undefined, { headers })
		expect(status).toBe(200)
		expect(data?.data.readAt).toBeTruthy()
		expect((await api.api.notifications.get({ query, headers })).data?.meta.unread).toBe(1)
	})

	it("returns 404 when marking another user's notification", async () => {
		const other = await createUser()
		const theirs = await NotificationService.notify(other.id, { type: 'test', title: 'Theirs', body: 'b' })
		const { headers } = await actingAs('member')
		expect((await api.api.notifications({ id: theirs.id }).read.post(undefined, { headers })).status).toBe(404)
	})
})

describe('POST /api/notifications/read-all', () => {
	it('marks all as read', async () => {
		const { user, headers } = await actingAs('member')
		await NotificationService.notify(user.id, { type: 'test', title: 'One', body: 'b' })
		await NotificationService.notify(user.id, { type: 'test', title: 'Two', body: 'b' })
		const { data } = await api.api.notifications['read-all'].post(undefined, { headers })
		expect(data?.data.updated).toBe(2)
		expect((await api.api.notifications.get({ query: { ...query, unread: true }, headers })).data?.data).toEqual([])
	})
})

describe('publishing', () => {
	it(
		'notifies the author when a post is published',
		async () => {
			const { user: author, headers: authorHeaders } = await actingAs('member')
			const post = await createPost({ authorId: author.id, status: 'pending_review' })
			const { headers: adminHeaders } = await actingAs('admin')
			await api.api.posts({ id: post.id }).publish.post(undefined, { headers: adminHeaders })

			const { data } = await api.api.notifications.get({ query, headers: authorHeaders })
			expect(data?.data[0]).toMatchObject({ type: 'post.published', body: post.title })

			const deadline = Date.now() + 10_000
			let mail = recentMails.find(
				(entry) => entry.to.includes(author.email) && entry.subject === 'Your post was published',
			)
			while (!mail && Date.now() < deadline) {
				await Bun.sleep(100)
				mail = recentMails.find(
					(entry) => entry.to.includes(author.email) && entry.subject === 'Your post was published',
				)
			}
			expect(mail?.text).toContain(post.title)
		},
		POLL_TIMEOUT_MS,
	)
})
