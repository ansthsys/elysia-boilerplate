# Email

The app sends transactional email with `sendMail(to, template(data))` over SMTP through [Nodemailer](https://nodemailer.com). Without `SMTP_HOST`, messages are printed to the console; in development they go to Mailpit. Any SMTP provider works through environment variables alone. This is core.

| Option                   | Use when                                             | You change                                | Details                                                  |
| ------------------------ | ---------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------- |
| Console (no `SMTP_HOST`) | tests, or a quick start without Docker               | nothing                                   | [How it works](#how-it-works)                            |
| Mailpit                  | local development with a real inbox                  | nothing (`.env.example` points to it)     | [Local development](#local-development)                  |
| SMTP provider            | production                                           | `SMTP_*` and `MAIL_FROM`                  | [Provider settings](#provider-settings)                  |
| Provider SDK             | batch API or provider-only features                  | `src/infra/mail.ts`                       | [Swap email provider](../recipes/swap-email-provider.md) |
| Queued sending           | high volume or slow providers; non-blocking requests | enqueue a job instead of `await sendMail` | [Blocking vs queued](#blocking-vs-queued)                |

## How it works

```mermaid
flowchart LR
  S[service] --> T["template(data) -> { subject, text, html }"]
  T --> M["sendMail(to, message)"]
  M -- SMTP_HOST set --> P[SMTP provider / Mailpit]
  M -- SMTP_HOST empty --> C["console + recentMails"]
```

| File                        | Role                                                          |
| --------------------------- | ------------------------------------------------------------- |
| `src/infra/mail.ts`         | `transport` (Nodemailer or `null`), `sendMail`, `recentMails` |
| `src/mail/layout.ts`        | `layout(title, bodyHtml)` and `escapeHtml(value)`             |
| `src/mail/*.ts`             | templates: `verifyEmail`, `resetPassword`, `testMessage`      |
| `scripts/send-test-mail.ts` | `bun run mail:test you@example.com`                           |

`sendMail` resolves once the SMTP server accepts the message and throws if it refuses. A failure is logged as `mail delivery failed` with the recipient count, never the addresses. The console transport keeps the last 50 messages in `recentMails`, which tests read.

Better Auth sends verification and password-reset emails through the same function (see [Auth](auth.md)).

## Configuration

| Variable                          | Default                                   | Required                                | Description                                                   |
| --------------------------------- | ----------------------------------------- | --------------------------------------- | ------------------------------------------------------------- |
| `MAIL_FROM`                       | `Elysia Boilerplate <no-reply@localhost>` | production: yes when `SMTP_HOST` is set | sender; in production the domain must be yours                |
| `MAIL_REPLY_TO`                   | —                                         | no                                      | reply-to address                                              |
| `SMTP_HOST`                       | —                                         | production: yes with email verification | empty uses the console transport                              |
| `SMTP_PORT`                       | `587`                                     | no                                      | `1025` for Mailpit                                            |
| `SMTP_SECURE`                     | `false`                                   | no                                      | `true` for implicit TLS (465); `false` upgrades with STARTTLS |
| `SMTP_USER`                       | —                                         | no                                      | provider user name                                            |
| `SMTP_PASSWORD`                   | —                                         | when `SMTP_USER` is set                 | password, SMTP key or API key                                 |
| `AUTH_REQUIRE_EMAIL_VERIFICATION` | `false`                                   | no                                      | in production it requires `SMTP_HOST`                         |

In production the app refuses to start with a placeholder sender domain (`localhost`, `example.com`/`.org`/`.net`, `resend.dev`, `*.test`, `*.local`) once `SMTP_HOST` is set.

## Local development

**Change**

```bash
docker compose up -d   # Mailpit: SMTP on 1025, UI on http://localhost:8025
```

`.env.example` already has `SMTP_HOST=localhost` and `SMTP_PORT=1025`.

**Verify**

```bash
bun run mail:test me@example.test
curl -s localhost:8025/api/v1/messages | head -c 200
```

Expected: `Sent test email to me@example.test (messageId: ...)`, and the message in the Mailpit UI.

**Gotchas**

- Mailpit accepts every address and delivers nothing outside your machine.
- Tests use the console transport (`SMTP_HOST=` in `.env.test.example`); only the SMTP test sets `SMTP_HOST` in a subprocess.

## Provider settings

**Change**

Set the values from your provider and a sender on a domain you verified with it:

```bash
MAIL_FROM="Acme <no-reply@mail.acme.com>"
SMTP_HOST=smtp.resend.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=resend
SMTP_PASSWORD=re_xxxxxxxx
```

| Provider          | `SMTP_HOST`                                    | `SMTP_PORT` / `SMTP_SECURE`    | `SMTP_USER`                             | `SMTP_PASSWORD`                                              |
| ----------------- | ---------------------------------------------- | ------------------------------ | --------------------------------------- | ------------------------------------------------------------ |
| Resend            | `smtp.resend.com`                              | 465 / `true`, or 587 / `false` | `resend`                                | API key                                                      |
| Amazon SES        | `email-smtp.<region>.amazonaws.com`            | 465 / `true`, or 587 / `false` | SMTP user name (20 characters)          | SMTP password from the SES console (not the AWS secret key)  |
| Postmark          | `smtp.postmarkapp.com`                         | 587 / `false` (STARTTLS)       | Server API token                        | the same Server API token                                    |
| Mailgun           | `smtp.mailgun.org` (EU: `smtp.eu.mailgun.org`) | 465 / `true`, or 587 / `false` | SMTP credential login of the domain     | its password                                                 |
| Brevo             | `smtp-relay.brevo.com`                         | 465 / `true`, or 587 / `false` | SMTP login from the Brevo SMTP settings | SMTP key (not the API key)                                   |
| SendGrid          | `smtp.sendgrid.net`                            | 465 / `true`, or 587 / `false` | `apikey`                                | API key with Mail permission                                 |
| Gmail / Workspace | `smtp.gmail.com`                               | 465 / `true`, or 587 / `false` | full email address                      | app password (requires 2-Step Verification); low volume only |

**Verify**

```bash
bun run mail:test you@your-domain.com
```

**Gotchas**

- `SMTP_SECURE=true` only with an implicit-TLS port (465). Port 587 with `SMTP_SECURE=true` fails with a TLS handshake error.
- Many cloud hosts block or throttle outgoing port 25; use 587 or 465.
- Set up SPF, DKIM and DMARC before sending real mail: [Email deliverability](../reference/email-deliverability.md).

## Writing templates

Rules:

- A template is a pure function: data in, `{ subject, text, html? }` out. No env, no I/O, no current time; pass everything in.
- `text` is required and contains every link, on its own line.
- Escape user data in `html` with `escapeHtml`, and wrap the body with `layout`.

```ts
export function welcome(data: { appName: string; name: string; appUrl: string }) {
	const subject = `Welcome to ${data.appName}`
	const text = `Hi ${data.name},\n\nYour account is ready:\n\n${data.appUrl}\n`
	const html = layout(
		subject,
		`<p>Hi ${escapeHtml(data.name)},</p><p><a href="${escapeHtml(data.appUrl)}">Open ${escapeHtml(data.appName)}</a></p>`,
	)
	return { subject, text, html }
}
```

Preview by sending it to Mailpit, for example from a scratch script: `await sendMail('me@example.test', welcome({ ... }))`.

## Sending from a module

A service builds the message and calls `sendMail`; the controller never sends mail:

```ts
await sendMail(user.email, welcome({ appName: env.APP_NAME, name: user.name, appUrl: env.APP_URL }))
```

## Blocking vs queued

| Approach                | Request latency                                    | Failure handling           | Use when                                   |
| ----------------------- | -------------------------------------------------- | -------------------------- | ------------------------------------------ |
| `await sendMail`        | adds the provider round trip, typically 100–500 ms | the request fails with 500 | low volume; the user must know it was sent |
| Queued (background job) | none                                               | retries in the worker      | high volume, slow providers, bulk mail     |

Verification and password-reset emails are awaited on purpose: it is correct on every platform. On serverless platforms, do not start work after the response without the platform's `waitUntil`.

The [background jobs example](../examples/background-jobs.md) adds `queueMail()`, the queued version with retries.

## Customizing

<details>
<summary>React Email templates (not included)</summary>

Render the React component inside the template function, so the template still returns `{ subject, text, html }`:

```tsx
import { render } from '@react-email/components'
import WelcomeEmail from './welcome-email'

export async function welcome(data: { name: string; appUrl: string }) {
	const html = await render(<WelcomeEmail {...data} />)
	const text = await render(<WelcomeEmail {...data} />, { plainText: true })
	return { subject: 'Welcome', text, html }
}
```

Install with `bun add @react-email/components react react-dom` and enable `"jsx": "react-jsx"` in `tsconfig.json`. See [React Email](https://react.email/docs/getting-started/manual-setup).

</details>

## Troubleshooting

| Symptom                                             | Cause                                                               | Fix                                                          |
| --------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------ |
| `ECONNREFUSED 127.0.0.1:1025`                       | Mailpit is not running, or the port is wrong                        | `docker compose up -d`; check `SMTP_PORT`                    |
| `Invalid login` / `535 Authentication failed`       | Wrong user or password, or an API key where an SMTP key is required | Use the provider's SMTP credentials from the table           |
| TLS handshake or `wrong version number` error       | `SMTP_SECURE=true` on port 587, or `false` on 465                   | 465 with `true`, 587 with `false`                            |
| Emails land in spam                                 | Missing SPF/DKIM/DMARC, new domain, poor list hygiene               | [Email deliverability](../reference/email-deliverability.md) |
| `MAIL_FROM must use a domain you own in production` | Placeholder sender with `SMTP_HOST` set in production               | Use an address on your verified domain                       |

## References

- [Nodemailer SMTP transport](https://nodemailer.com/smtp/)
- [Mailpit](https://mailpit.axllent.org/docs/)
- [Resend SMTP](https://resend.com/docs/send-with-smtp)
- [Amazon SES SMTP endpoints](https://docs.aws.amazon.com/general/latest/gr/ses.html) and [credentials](https://docs.aws.amazon.com/ses/latest/dg/smtp-credentials.html)
- [Postmark SMTP](https://postmarkapp.com/developer/user-guide/send-email-with-smtp)
- [Mailgun SMTP](https://documentation.mailgun.com/docs/mailgun/user-manual/sending-messages/send-smtp) and [regions](https://documentation.mailgun.com/docs/mailgun/api-reference/api-overview)
- [Brevo SMTP relay](https://developers.brevo.com/docs/smtp-integration)
- [SendGrid SMTP](https://www.twilio.com/docs/sendgrid/for-developers/sending-email/integrating-with-the-smtp-api)
- [Google Workspace: send email from an app](https://knowledge.workspace.google.com/admin/gmail/send-email-from-a-printer-scanner-or-app) and [app passwords](https://support.google.com/accounts/answer/185833)
