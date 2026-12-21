import { escapeHtml, layout } from './layout'

export interface ResetPasswordData {
	appName: string
	name: string
	url: string
	expiresInMinutes: number
}

export function resetPassword(data: ResetPasswordData) {
	const subject = `Reset your ${data.appName} password`
	const text = `Hi ${data.name},\n\nUse this link to choose a new password. It expires in ${data.expiresInMinutes} minutes:\n\n${data.url}\n\nIf you did not ask for a reset, ignore this email; your password stays the same.\n`
	const html = layout(
		subject,
		`<p>Hi ${escapeHtml(data.name)},</p><p>Use this link to choose a new password. It expires in ${data.expiresInMinutes} minutes:</p><p><a href="${escapeHtml(data.url)}">Reset password</a></p><p>If you did not ask for a reset, ignore this email; your password stays the same.</p>`,
	)
	return { subject, text, html }
}
