import { escapeHtml, layout } from './layout'

export interface WelcomeData {
	appName: string
	name: string
	appUrl: string
}

export function welcome(data: WelcomeData) {
	const subject = `Welcome to ${data.appName}`
	const text = `Hi ${data.name},\n\nYour account is ready:\n\n${data.appUrl}\n`
	const html = layout(
		subject,
		`<p>Hi ${escapeHtml(data.name)},</p><p>Your account is ready: <a href="${escapeHtml(data.appUrl)}">${escapeHtml(data.appUrl)}</a></p>`,
	)
	return { subject, text, html }
}
