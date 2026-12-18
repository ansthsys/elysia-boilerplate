# Email deliverability

A checklist for getting transactional email into inboxes. The app only hands messages to your provider; whether they arrive depends on DNS, reputation and list hygiene, which are configured outside the code.

## Before the first real email

- [ ] **Verify the sending domain** with your provider and send only from it (`MAIL_FROM`). The app refuses placeholder domains in production.
- [ ] **Use a dedicated subdomain** for transactional mail, for example `mail.your-domain.com`, so its reputation is separate from your main domain and from marketing mail.
- [ ] **Publish SPF, DKIM and DMARC** records (below), using the exact values your provider shows.
- [ ] **Send a test** with `bun run mail:test you@your-domain.com` and check the headers in the received message: `spf=pass`, `dkim=pass`, `dmarc=pass`.

## SPF, DKIM, DMARC

| Record                  | What it does                                                             | Example                                              |
| ----------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------- |
| SPF (TXT)               | lists the servers allowed to send for the domain                         | `v=spf1 include:<provider spf domain> ~all`          |
| DKIM (TXT or CNAME)     | publishes the public key that verifies the message signature             | provided by the provider, e.g. `resend._domainkey`   |
| DMARC (TXT at `_dmarc`) | tells receivers what to do when SPF/DKIM fail, and where to send reports | `v=DMARC1; p=none; rua=mailto:dmarc@your-domain.com` |

DMARC policy progression, once reports show your mail passing:

1. `p=none`: monitor only, collect reports for a few weeks.
2. `p=quarantine`: failing mail goes to spam.
3. `p=reject`: failing mail is refused.

## Reputation

- [ ] **Warm up** a new domain or dedicated IP: start with low daily volume and increase gradually over days to weeks.
- [ ] **Consent**: send marketing mail only with explicit opt-in; use double opt-in (confirm by email) for lists.
- [ ] **List hygiene**: never send again to hard-bounced or complained addresses; keep a suppression list.
- [ ] **Unsubscribe** for bulk or marketing mail: include `List-Unsubscribe` and `List-Unsubscribe-Post: List-Unsubscribe=One-Click` headers. Transactional mail (verification, password reset) does not need them.

## Thresholds to watch

| Metric              | Keep below |
| ------------------- | ---------- |
| Bounce rate         | 4%         |
| Spam complaint rate | 0.08%      |

Providers can pause sending above these levels.

## Testing

- Use provider sandbox addresses in automated checks, never real inboxes. Resend, for example, offers `delivered@resend.dev` and `bounced@resend.dev`.
- Local and CI tests use Mailpit or the console transport; they never reach a real provider.

## Monitoring (optional, not implemented)

Providers report bounces, complaints and deliveries through webhooks. To act on them, add a route that verifies the provider's webhook signature and adds bounced or complained addresses to a suppression table that `sendMail` callers check. The boilerplate does not include this.

## References

- [Google: email sender guidelines](https://support.google.com/a/answer/81126)
- [DMARC overview](https://dmarc.org/overview/)
- [RFC 8058: one-click unsubscribe](https://www.rfc-editor.org/rfc/rfc8058)
