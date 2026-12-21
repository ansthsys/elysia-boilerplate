# New auth plugin

## Goal

Enable another [Better Auth plugin](https://www.better-auth.com/docs/concepts/plugins) the documented way. The worked example is `bearer`: mobile apps and CLIs sign in once and send `Authorization: Bearer <token>` instead of a cookie. It needs no new tables.

| Plugin                             | Typical use                     | Tables |
| ---------------------------------- | ------------------------------- | ------ |
| `bearer` (this recipe)             | mobile, desktop and CLI clients | none   |
| `twoFactor`                        | TOTP or OTP second factor       | yes    |
| `passkey` (`@better-auth/passkey`) | WebAuthn sign-in                | yes    |
| `organization`                     | teams, members, invitations     | yes    |
| `magicLink`                        | password-less email sign-in     | none   |

## Steps

### 1. Install if needed

`bearer` ships with `better-auth`. Plugins published as separate packages are installed with their pinned version:

```bash
bun add --exact @better-auth/<plugin>@<better-auth version>
```

### 2. Add it to the `plugins` array

In `src/infra/auth/index.ts`:

```ts
import { admin, bearer, openAPI } from 'better-auth/plugins'

plugins: [
	bearer(),
	// ...existing plugins
],
```

To make it switchable, add a variable (for example `BEARER_ENABLED: bool('BEARER_ENABLED', false)`) to `src/config/env.ts`, `.env.example`, `.env.test.example` and the [environment reference](../reference/env-vars.md), then use `...(env.BEARER_ENABLED ? [bearer()] : [])`.

### 3. Add the client side

With `bearer`, sign-in responses carry a `set-auth-token` header. The client stores it and sends it back:

```ts
export const authClient = createAuthClient({
	baseURL: 'https://api.example.com',
	fetchOptions: {
		onSuccess: (ctx) => {
			const token = ctx.response.headers.get('set-auth-token')
			if (token) saveToken(token)
		},
		auth: { type: 'Bearer', token: () => loadToken() ?? '' },
	},
})
```

`saveToken` / `loadToken` use the platform's secure storage (Keychain/Keystore on mobile, an OS credential store for CLIs). Browser frontends keep using the cookie. If a browser client must read the header, add `set-auth-token` to `exposeHeaders` in `src/http/plugins/cors.ts`.

### 4. Regenerate the auth tables

```bash
bun run auth:generate
bun run db:generate --name bearer
bun run db:migrate
```

For `bearer`, `db:generate` reports `No schema changes, nothing to migrate`. Plugins with tables produce a migration; review it before committing.

### 5. Guards and tests

`bearer` makes `auth.api.getSession()` read the `Authorization` header, so `auth: true`, `role` and `permission` accept bearer tokens without changes. Add a test that signs in, takes `set-auth-token` and calls a protected route with it:

```ts
const { headers } = await auth.api.signInEmail({ body: { email, password }, returnHeaders: true })
const token = headers.get('set-auth-token')
const response = await app.handle(
	new Request('http://localhost/api/posts', { headers: { authorization: `Bearer ${token}` } }),
)
expect(response.status).not.toBe(401)
```

### 6. Docs and the coverage row

Describe the new option in [Auth](../guides/auth.md) and add a row to the [feature coverage](../reference/feature-coverage.md) table.

> **Do not**
> - add a plugin registry, a plugin loader or a config file listing plugins;
> - wrap a plugin in your own function or rename its options.
>
> The `plugins` array in `src/infra/auth/index.ts` is the single place.

## Verify

```bash
bun run typecheck && bun test
curl -s localhost:3000/api/auth/get-session -H "authorization: Bearer <set-auth-token value>"
```

Expected: tests pass, and the session JSON (not `null`) for a valid token.

## References

- [Better Auth: plugins](https://www.better-auth.com/docs/concepts/plugins)
- [Better Auth: bearer](https://www.better-auth.com/docs/plugins/bearer)
- [Better Auth: two-factor](https://www.better-auth.com/docs/plugins/2fa)
- [Better Auth: organization](https://www.better-auth.com/docs/plugins/organization)
