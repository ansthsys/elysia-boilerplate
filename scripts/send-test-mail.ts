import { env } from '#config/env'
import { sendMail } from '#infra/mail'
import { testMessage } from '#mail/test-message'

const to = Bun.argv[2]
if (!to) {
	console.error('Usage: bun run mail:test <recipient@example.com>')
	process.exit(1)
}

try {
	const { messageId } = await sendMail(to, testMessage({ appName: env.APP_NAME, sentAt: new Date().toISOString() }))
	console.log(`Sent test email to ${to} (messageId: ${messageId})`)
} catch (error) {
	console.error('Sending failed:', error)
	process.exit(1)
}
