import { env } from '#config/env'
import { boss } from '#infra/boss'
import { logger } from '#infra/logger'
import { sendMail } from '#infra/mail'
import { postsPendingReview } from '#mail/posts-pending-review'
import * as AdminService from '#modules/admin/service'
import * as PostService from '#modules/posts/service'

export const POSTS_DIGEST = 'posts-digest'

/** Emails active admins the posts waiting for review; does nothing when there are none. */
export async function runPostsDigest() {
	const pending = await PostService.listPendingReview()
	if (pending.length === 0) return
	const admins = await AdminService.listAdminEmails()
	if (admins.length === 0) return
	const items = pending.map((post) => ({ title: post.title, url: `${env.APP_URL}/api/posts/${post.id}` }))
	await sendMail(admins, postsPendingReview({ appName: env.APP_NAME, count: pending.length, items }))
}

export async function workPostsDigest(pollingIntervalSeconds?: number) {
	await boss.createQueue(POSTS_DIGEST)
	await boss.work(POSTS_DIGEST, { pollingIntervalSeconds }, async () => {
		await runPostsDigest()
		logger.info({ queue: POSTS_DIGEST }, 'job completed')
	})
}

export async function schedulePostsDigest() {
	if (env.POSTS_DIGEST_ENABLED) {
		await boss.schedule(POSTS_DIGEST, '0 8 * * 1-5', null, { tz: 'UTC' })
		return
	}
	// The schedule may not exist yet; unscheduling is only cleanup.
	await boss.unschedule(POSTS_DIGEST).catch(() => undefined)
}
