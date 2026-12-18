import { describe, expect, it } from 'bun:test'
import { recentMails, sendMail } from '#infra/mail'
import { testMessage } from '#mail/test-message'
import { runFixture } from './helpers/run-fixture'

const productionEnv = {
	NODE_ENV: 'production',
	APP_URL: 'https://api.example.com',
	BETTER_AUTH_SECRET: 'production-secret-that-is-at-least-32-characters',
}

describe('sendMail', () => {
	it('prints and records messages without SMTP_HOST', async () => {
		await sendMail('a@example.test', { subject: 'S', text: 'T' })
		expect(recentMails.at(-1)).toMatchObject({ to: ['a@example.test'], subject: 'S' })
	})

	it('delivers through SMTP', async () => {
		const result = await runFixture('mail', { SMTP_HOST: 'localhost', SMTP_PORT: '1025' })
		const { subject } = result.json() as { subject: string }
		let count = 0
		for (let attempt = 0; attempt < 20 && count !== 1; attempt++) {
			const response = await fetch(
				`http://localhost:8025/api/v1/search?query=${encodeURIComponent(`subject:"${subject}"`)}`,
			)
			count = ((await response.json()) as { messages_count: number }).messages_count
			if (count !== 1) await Bun.sleep(100)
		}
		expect(count).toBe(1)
	})
})

describe('mail environment', () => {
	it('rejects placeholder sender in production', async () => {
		const result = (
			await runFixture('env', {
				...productionEnv,
				SMTP_HOST: 'smtp.example.com',
				MAIL_FROM: 'App <no-reply@example.com>',
			})
		).json()
		expect(result.message).toContain('MAIL_FROM must use a domain you own')
	})

	it('requires SMTP_PASSWORD with SMTP_USER', async () => {
		const result = (await runFixture('env', { SMTP_USER: 'user', SMTP_PASSWORD: '' })).json()
		expect(result.message).toContain('SMTP_PASSWORD is required when SMTP_USER is set')
	})
})

describe('mail templates', () => {
	it('templates: test message has text and escaped html', () => {
		const message = testMessage({ appName: '<App>', sentAt: '2026-01-01T00:00:00Z' })
		expect(message.text).toContain('<App>')
		expect(message.html).toContain('&lt;App&gt;')
	})
})
