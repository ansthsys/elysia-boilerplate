import { escapeHtml, layout } from './layout'

export interface TestMessageData {
	appName: string
	sentAt: string
}

export function testMessage(data: TestMessageData) {
	const subject = `${data.appName} test email`
	const text = `This is a test email from ${data.appName}, sent at ${data.sentAt}.\n\nIf you can read it, SMTP delivery works.\n`
	const html = layout(
		subject,
		`<p>This is a test email from ${escapeHtml(data.appName)}, sent at ${escapeHtml(data.sentAt)}.</p><p>If you can read it, SMTP delivery works.</p>`,
	)
	return { subject, text, html }
}
