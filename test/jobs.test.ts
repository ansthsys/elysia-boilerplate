import { afterAll, beforeAll, describe, expect, it } from 'bun:test'
import { boss } from '#infra/boss'
import { recentMails } from '#infra/mail'
import { startJobs, stopJobs } from '#jobs/index'
import { runPostsDigest } from '#jobs/posts-digest'
import { queueMail } from '#jobs/send-mail'
import { createPost, createUser } from './helpers'

async function waitFor<T>(find: () => T | undefined | Promise<T | undefined>, timeoutMs = 10_000) {
	const deadline = Date.now() + timeoutMs
	while (Date.now() < deadline) {
		const found = await find()
		if (found) return found
		await Bun.sleep(100)
	}
	throw new Error('waitFor: timed out')
}

// Queued work is polled for up to 15 s; the test timeout must outlast that window (Bun's default is 5 s).
const POLL_TIMEOUT_MS = 20_000

beforeAll(async () => {
	await startJobs({ runWorkers: true, pollingIntervalSeconds: 0.5 })
})

afterAll(async () => {
	await stopJobs()
})

describe('jobs', () => {
	it(
		'sends a queued email through the worker',
		async () => {
			const subject = `Queued ${Bun.randomUUIDv7()}`
			await queueMail('q@example.test', { subject, text: 'x' })
			const mail = await waitFor(() => recentMails.find((entry) => entry.subject === subject))
			expect(mail.to).toEqual(['q@example.test'])
		},
		POLL_TIMEOUT_MS,
	)

	it(
		'drains a burst of queued emails without waiting for each poll',
		async () => {
			const subject = `Burst ${Bun.randomUUIDv7()}`
			const started = Date.now()
			await Promise.all(
				Array.from({ length: 8 }, (_, index) => queueMail(`b${index}@example.test`, { subject, text: 'x' })),
			)
			await waitFor(() => recentMails.filter((entry) => entry.subject === subject).length === 8 || undefined)
			// One job per 0.5 s poll would need about 4 s.
			expect(Date.now() - started).toBeLessThan(2_500)
		},
		POLL_TIMEOUT_MS,
	)

	it(
		'retries a failing job',
		async () => {
			const queue = `test-retry-${Bun.randomUUIDv7()}`
			await boss.createQueue(queue)
			let attempts = 0
			await boss.work(queue, { pollingIntervalSeconds: 0.5 }, async () => {
				attempts += 1
				if (attempts === 1) throw new Error('first attempt fails')
			})
			const id = await boss.send(queue, {}, { retryLimit: 1, retryDelay: 1 })
			const job = await waitFor(async () => {
				const current = id ? await boss.getJobById(queue, id) : null
				return current?.state === 'completed' ? current : undefined
			}, 15_000)
			expect(attempts).toBe(2)
			expect(job.retryCount).toBe(1)
		},
		POLL_TIMEOUT_MS,
	)

	it(
		'queues a welcome email on sign-up',
		async () => {
			const user = await createUser()
			const mail = await waitFor(() =>
				recentMails.find((entry) => entry.to.includes(user.email) && entry.subject.startsWith('Welcome to')),
			)
			expect(mail.text).toContain(user.name)
		},
		POLL_TIMEOUT_MS,
	)

	it('sends the digest to admins when posts are pending', async () => {
		const admin = await createUser({ role: 'admin' })
		const author = await createUser()
		await createPost({ authorId: author.id, status: 'pending_review' })
		await runPostsDigest()
		const mail = recentMails.findLast((entry) => entry.subject.includes('posts waiting for review'))
		expect(mail?.to).toContain(admin.email)
	})

	it('does not start pg-boss on import', async () => {
		const proc = Bun.spawn(
			['bun', '-e', "await import('./src/jobs/index.ts'); await import('./src/infra/boss.ts'); console.log('ok')"],
			{ stdout: 'pipe', stderr: 'pipe' },
		)
		const timeout = setTimeout(() => proc.kill(), 5000)
		const [stdout, exitCode] = await Promise.all([new Response(proc.stdout).text(), proc.exited])
		clearTimeout(timeout)
		expect(exitCode).toBe(0)
		expect(stdout.trim()).toBe('ok')
	})
})
