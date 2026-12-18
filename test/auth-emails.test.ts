import { describe, expect, it } from 'bun:test'
import { app } from '#app'
import { recentMails } from '#infra/mail'
import { actingAs } from './helpers'
import { runFixture } from './helpers/run-fixture'

const post = (path: string, body: unknown) =>
	app.handle(
		new Request(`http://localhost${path}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin: 'http://localhost:5173' },
			body: JSON.stringify(body),
		}),
	)

function tokenFrom(text: string) {
	const url = new URL(text.match(/https?:\/\/\S+/)?.[0] ?? '')
	return url.searchParams.get('token') ?? url.pathname.match(/\/reset-password\/([^/]+)/)?.[1] ?? ''
}

describe('password reset', () => {
	it('sends a password reset email with a working link', async () => {
		const { user } = await actingAs()
		const request = await post('/api/auth/request-password-reset', {
			email: user.email,
			redirectTo: 'http://localhost:5173/reset',
		})
		expect(request.status).toBe(200)

		const mail = recentMails.at(-1)
		expect(mail?.to).toEqual([user.email])
		expect(mail?.subject).toStartWith('Reset your')

		const token = tokenFrom(mail?.text ?? '')
		expect(token).not.toBe('')
		expect((await post('/api/auth/reset-password', { newPassword: 'newpassword123', token })).status).toBe(200)
		expect((await post('/api/auth/sign-in/email', { email: user.email, password: 'newpassword123' })).status).toBe(200)
	})
})

describe('email verification', () => {
	it('sends a verification email on sign-up when required', async () => {
		const result = (await runFixture('auth-emails', { AUTH_REQUIRE_EMAIL_VERIFICATION: 'true' })).json()
		expect(result.subject).toStartWith('Verify your email')
		expect(result.signIn).toBeGreaterThanOrEqual(400)
	})

	it('refuses verification without SMTP in production', async () => {
		const result = (
			await runFixture('env', {
				NODE_ENV: 'production',
				APP_URL: 'https://api.example.com',
				BETTER_AUTH_SECRET: 'production-secret-that-is-at-least-32-characters',
				AUTH_REQUIRE_EMAIL_VERIFICATION: 'true',
				SMTP_HOST: '',
			})
		).json()
		expect(result.message).toContain('SMTP_HOST is required in production when AUTH_REQUIRE_EMAIL_VERIFICATION=true')
	})
})
