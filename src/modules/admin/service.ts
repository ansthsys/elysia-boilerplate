import * as FileService from '#modules/files/service'
import * as PostService from '#modules/posts/service'
import { pageMeta } from '#shared'
import type { AdminUserListQuery } from './model'
import * as repository from './repository'

export async function overview() {
	const [users, posts, files] = await Promise.all([
		repository.userCounts(),
		PostService.countByStatus(),
		FileService.stats(),
	])
	return { users, posts, files }
}

export async function listUsers(query: AdminUserListQuery) {
	const { rows, total } = await repository.listUsers(query)
	const postCounts = await PostService.countByAuthors(rows.map((row) => row.id))
	return {
		items: rows.map((row) => ({ ...row, postCount: postCounts.get(row.id) ?? 0 })),
		meta: pageMeta(query, total),
	}
}

/** Emails of active admins, for notifications such as the posts digest. */
export async function listAdminEmails() {
	return repository.listAdminEmails()
}
