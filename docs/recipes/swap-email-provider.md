# Swap email provider

## Goal

Send through another provider. Most providers need only new environment variables (A). Use a provider SDK (B, C) when you need its HTTP API: batch sending, provider-specific features, or a host that blocks SMTP ports.

## Steps

### A. Another SMTP provider

Change the variables only; no code changes. Values per provider are in [Email → Provider settings](../guides/email.md#provider-settings).

```bash
SMTP_HOST=smtp.postmarkapp.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=<server token>
SMTP_PASSWORD=<server token>
MAIL_FROM="Acme <no-reply@mail.acme.com>"
```

### B. Resend SDK

1. Install the SDK:

   ```bash
   bun add --exact resend@<version>
   ```

2. Add `RESEND_API_KEY` to `src/config/env.ts`, `.env.example` and the [environment reference](../reference/env-vars.md).

3. Replace the body of `sendMail` in `src/infra/mail.ts`: call `resend.emails.send({ from, to, subject, text, html, replyTo })` and throw when it returns an `error`. The full file is below; it is not typechecked in this repository because `resend` is not installed.

   <details>
   <summary><code>src/infra/mail.ts</code> with the Resend SDK</summary>

   ```ts
   import { Resend } from 'resend'
   import { env } from '#config/env'
   import { logger } from '#infra/logger'

   export interface MailMessage {
   	subject: string
   	text: string
   	html?: string
   }

   const resend = new Resend(env.RESEND_API_KEY)

   /** Sends an email through the Resend API and throws when Resend rejects it. */
   export async function sendMail(to: string | string[], message: MailMessage) {
   	const recipients = Array.isArray(to) ? to : [to]
   	const { data, error } = await resend.emails.send({
   		from: env.MAIL_FROM,
   		to: recipients,
   		replyTo: env.MAIL_REPLY_TO,
   		...message,
   	})
   	if (error) {
   		logger.error({ err: error, recipients: recipients.length, subject: message.subject }, 'mail delivery failed')
   		throw new Error(`Resend: ${error.name}: ${error.message}`)
   	}
   	return { messageId: data.id }
   }
   ```

   </details>

   Keep the console fallback if you still want it in development: branch on `env.RESEND_API_KEY` the same way the SMTP version branches on `SMTP_HOST`.

4. Handle `429` responses by their error name:

   | `error.name`             | Meaning                                                 | Action                                                         |
   | ------------------------ | ------------------------------------------------------- | -------------------------------------------------------------- |
   | `rate_limit_exceeded`    | more than 10 requests per second for the team (default) | retry later, for example through a background job with backoff |
   | `daily_quota_exceeded`   | free plan: 100 emails per day                           | do not retry; alert, wait for the reset (midnight UTC)         |
   | `monthly_quota_exceeded` | plan's monthly limit (free: 3,000)                      | do not retry; alert, upgrade the plan                          |

5. For bulk sends, use `resend.batch.send([...])`: up to 100 messages per call.

6. Resend does not queue or retry for you. Put retries in your own background job.

### C. Amazon SES or Postmark SDKs

Follow the same pattern: install the SDK, replace the body of `sendMail`, keep the `{ subject, text, html }` message shape and the error log with the recipient count.

| Provider   | SDK                     | Send call                                                     |
| ---------- | ----------------------- | ------------------------------------------------------------- |
| Amazon SES | `@aws-sdk/client-sesv2` | `client.send(new SendEmailCommand({ ... }))`                  |
| Postmark   | `postmark`              | `client.sendEmail({ From, To, Subject, TextBody, HtmlBody })` |

Templates, callers and tests do not change: they only use `sendMail`.

## Verify

```bash
bun run mail:test you@your-domain.com
bun test
```

Expected: the test email arrives, and tests still pass (they use the console transport).

## References

- [Resend: send email (Node.js)](https://resend.com/docs/send-with-nodejs)
- [Resend: errors](https://resend.com/docs/api-reference/errors)
- [Resend: usage limits](https://resend.com/docs/api-reference/rate-limit)
- [Resend: batch emails](https://resend.com/docs/api-reference/emails/send-batch-emails)
- [Resend: pricing](https://resend.com/pricing)
- [Amazon SES API v2: SendEmail](https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_SendEmail.html)
- [Postmark: Node.js library](https://postmarkapp.com/developer/integration/official-libraries#node-js)
