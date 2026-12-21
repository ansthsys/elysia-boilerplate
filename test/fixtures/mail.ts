import { sendMail } from '#infra/mail'
import { testMessage } from '#mail/test-message'

const message = testMessage({ appName: `smtp-check-${Bun.randomUUIDv7()}`, sentAt: new Date().toISOString() })
const { messageId } = await sendMail('smtp-check@example.test', message)
console.log(JSON.stringify({ subject: message.subject, messageId }))
