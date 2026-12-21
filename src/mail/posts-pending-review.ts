import { escapeHtml, layout } from './layout'

export interface PostsPendingReviewData {
	appName: string
	count: number
	items: { title: string; url: string }[]
}

export function postsPendingReview(data: PostsPendingReviewData) {
	const subject = `${data.appName}: posts waiting for review (${data.count})`
	const text = `${data.count} post(s) are waiting for review:\n\n${data.items.map((item) => `- ${item.title}\n  ${item.url}`).join('\n')}\n`
	const list = data.items
		.map((item) => `<li><a href="${escapeHtml(item.url)}">${escapeHtml(item.title)}</a></li>`)
		.join('')
	const html = layout(subject, `<p>${data.count} post(s) are waiting for review:</p><ul>${list}</ul>`)
	return { subject, text, html }
}
