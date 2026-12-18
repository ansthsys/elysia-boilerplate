import { escapeHtml, layout } from './layout'

export interface VerifyEmailData {
	appName: string
	name: string
	url: string
}

export function verifyEmail(data: VerifyEmailData) {
	const subject = `Verify your email for ${data.appName}`
	const text = `Hi ${data.name},\n\nConfirm your email address to finish setting up your ${data.appName} account:\n\n${data.url}\n\nIf you did not create an account, ignore this email.\n`
	const html = layout(
		subject,
		`<p>Hi ${escapeHtml(data.name)},</p><p>Confirm your email address to finish setting up your ${escapeHtml(data.appName)} account:</p><p><a href="${escapeHtml(data.url)}">Verify email</a></p><p>If you did not create an account, ignore this email.</p>`,
	)
	return { subject, text, html }
}
