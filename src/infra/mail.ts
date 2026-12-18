import nodemailer from 'nodemailer'
import { env, isTest } from '#config/env'
import { logger } from '#infra/logger'

export interface MailMessage {
	subject: string
	text: string
	html?: string
}

export interface SentMail extends MailMessage {
	to: string[]
}

export const transport = env.SMTP_HOST
	? nodemailer.createTransport({
			host: env.SMTP_HOST,
			port: env.SMTP_PORT,
			secure: env.SMTP_SECURE,
			...(env.SMTP_USER && { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } }),
		})
	: null

/** The last 50 messages handled by the console transport, newest last. Useful in tests. */
export const recentMails: SentMail[] = []

/** Sends an email and resolves once the SMTP server accepts it. Without SMTP_HOST the message is printed instead. */
export async function sendMail(to: string | string[], message: MailMessage) {
	const recipients = Array.isArray(to) ? to : [to]
	if (!transport) {
		recentMails.push({ to: recipients, ...message })
		if (recentMails.length > 50) recentMails.shift()
		if (!isTest) console.info(formatConsoleMail(recipients, message))
		return { messageId: `console-${Bun.randomUUIDv7()}` }
	}
	try {
		const info = await transport.sendMail({
			from: env.MAIL_FROM,
			replyTo: env.MAIL_REPLY_TO,
			to: recipients,
			...message,
		})
		return { messageId: info.messageId }
	} catch (error) {
		logger.error({ err: error, recipients: recipients.length, subject: message.subject }, 'mail delivery failed')
		throw error
	}
}

function formatConsoleMail(to: string[], message: MailMessage) {
	const rule = '-'.repeat(60)
	return [
		rule,
		`To: ${to.join(', ')}`,
		`From: ${env.MAIL_FROM}`,
		`Subject: ${message.subject}`,
		'',
		message.text,
		...(message.html ? ['', '[html]', message.html] : []),
		rule,
	].join('\n')
}
