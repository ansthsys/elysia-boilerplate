import { escapeHtml, layout } from './layout'

export interface NotificationEmailData {
	appName: string
	title: string
	body: string
	url?: string | null
}

export function notification(data: NotificationEmailData) {
	const subject = data.title
	const text = `${data.title}\n\n${data.body}\n${data.url ? `\n${data.url}\n` : ''}\n${data.appName}\n`
	const link = data.url ? `<p><a href="${escapeHtml(data.url)}">Open</a></p>` : ''
	const html = layout(
		subject,
		`<p><strong>${escapeHtml(data.title)}</strong></p><p>${escapeHtml(data.body)}</p>${link}`,
	)
	return { subject, text, html }
}
