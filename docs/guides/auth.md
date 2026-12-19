# Auth

Authentication uses [Better Auth](https://www.better-auth.com): email and password with cookie sessions, mounted at `/api/auth/*`. Route guards (`auth`, `role`, `permission`) protect your own routes. Roles, API keys and GitHub OAuth are switched by environment variables, and auth can be turned off for public-only APIs. This is core.

| Option             | Use when                                               | You change                                  | Section                                         |
| ------------------ | ------------------------------------------------------ | ------------------------------------------- | ----------------------------------------------- |
| Sessions (default) | a web frontend signs users in                          | nothing                                     | [How it works](#how-it-works)                   |
| Admin & roles      | some actions need an admin; admin user management      | `ADMIN_ENABLED` (on by default)             | [Roles and permissions](#roles-and-permissions) |
| API keys           | scripts, CI, server-to-server or customer integrations | `API_KEYS_ENABLED=true`                     | [API keys](#api-keys)                           |
| GitHub OAuth       | users sign in with GitHub                              | `GITHUB_CLIENT_ID` + `GITHUB_CLIENT_SECRET` | [GitHub OAuth](#github-oauth)                   |
| No auth            | the API is entirely public                             | `AUTH_ENABLED=false`                        | [Removing](#removing)                           |

## How it works

```mermaid
sequenceDiagram
  participant C as Client
  participant A as /api/auth/*
  participant B as Better Auth
  participant R as Protected route
  C->>A: POST /api/auth/sign-in/email
  A->>B: auth.handler(request)
  B-->>C: 200 + Set-Cookie: better-auth.session_token
  C->>R: GET /api/... (cookie)
  R->>B: guard: auth.api.getSession(headers)
  B-->>R: { user, session }
  R-->>C: 200 { data }
```

| File                              | Role                                                                    |
| --------------------------------- | ----------------------------------------------------------------------- |
| `src/infra/auth/index.ts`         | the `auth` instance: database, email/password, sessions, plugins        |
| `src/infra/auth/access.ts`        | `Actor` and `can()` for services                                        |
| `src/shared/permissions.ts`       | statements, roles, `hasPermission` (client-safe)                        |
| `src/http/plugins/auth-routes.ts` | mounts `/api/auth/*`; 404 envelope when auth is off                     |
| `src/http/plugins/auth-guard.ts`  | the `auth`, `role` and `permission` macros                              |
| `src/infra/db/schema/auth.ts`     | `users`, `sessions`, `accounts`, `verifications`, `apikeys` (generated) |

The session cookie is `HttpOnly`, `SameSite=Lax`, valid for 7 days and refreshed at most once a day while the user is active. In production it is `Secure` and named `__Secure-better-auth.session_token`. Sign-out deletes the session row, so a copied cookie stops working immediately. Sign-in requests from origins outside `CORS_ORIGINS` are rejected (`INVALID_ORIGIN`).

The sign-in response body also contains a `token`. A web frontend ignores it: only the signed cookie is accepted. It is used by token-based clients (see the [bearer recipe](../recipes/new-auth-plugin.md)).

Responses from `/api/auth/*` use Better Auth's own error shape (`{ "message", "code" }`), not the `{ "error": { ... } }` envelope of your routes.

## Configuration

| Variable                          | Default | Required            | Description                                                                                     |
| --------------------------------- | ------- | ------------------- | ----------------------------------------------------------------------------------------------- |
| `AUTH_ENABLED`                    | `true`  | no                  | `false` turns auth off: `/api/auth/*` answers 404                                               |
| `BETTER_AUTH_SECRET`              | —       | yes when auth is on | at least 32 characters (`openssl rand -base64 32`); the example value is rejected in production |
| `ADMIN_ENABLED`                   | `true`  | no                  | roles, admin endpoints and `role` / `permission` guards                                         |
| `API_KEYS_ENABLED`                | `false` | no                  | `auth: true` routes also accept `X-Api-Key`                                                     |
| `AUTH_REQUIRE_EMAIL_VERIFICATION` | `false` | no                  | users must verify their email before signing in; in production it requires `SMTP_HOST`          |
| `GITHUB_CLIENT_ID`                | —       | no                  | set together with the secret to enable GitHub sign-in                                           |
| `GITHUB_CLIENT_SECRET`            | —       | no                  | set together with the ID                                                                        |

`APP_URL` is Better Auth's base URL (callbacks, redirects) and `CORS_ORIGINS` its trusted origins.

## Behavior matrix

| Behavior                                      | AUTH off | AUTH on, ADMIN off | AUTH on, ADMIN on |
| --------------------------------------------- | -------- | ------------------ | ----------------- |
| `GET /api/auth/ok`                            | 404      | 200                | 200               |
| `GET /api/auth/admin/list-users` (as admin)   | 404      | 404                | 200               |
| public route                                  | 200      | 200                | 200               |
| `auth: true` route, no session                | 401      | 401                | 401               |
| `auth: true` route, member session            | n/a      | 2xx                | 2xx               |
| `role: 'admin'` route, admin session          | 404      | 404                | 2xx               |
| `role: 'admin'` route, member session         | 404      | 404                | 403               |
| `/docs/json` contains `/api/auth/admin` paths | no       | no                 | yes               |
| `/docs/json` contains `role` routes           | no       | no                 | yes               |

Toggling `ADMIN_ENABLED` or `API_KEYS_ENABLED` never needs a migration: their columns and tables always exist.

## Protecting routes

**Change**

Add the guard to the module and set the option on each route:

```ts
.use(authGuard)
.post('/', async ({ body, user }) => status(201, ok(await PostService.create(user, body))), {
	auth: true,
	body: PostCreate,
	response: { 201: PostResponse, ...errorResponses(401) },
	detail: { summary: 'Create a post' },
})
```

| Option                              | Gives the handler | Fails with                                  |
| ----------------------------------- | ----------------- | ------------------------------------------- |
| `auth: true`                        | `user`, `session` | 401 without a session (or valid API key)    |
| `role: 'admin'` or `['admin', ...]` | `user`, `session` | 401 / 403; 404 and hidden when admin is off |
| `permission: { post: ['delete'] }`  | `user`, `session` | 401 / 403; 404 and hidden when admin is off |

**Verify**

```bash
curl -s localhost:3000/api/posts -X POST -H 'content-type: application/json' -d '{}'
```

Expected: 401 with `"code":"UNAUTHORIZED"`.

**Gotchas**

- Member actions use `auth: true` plus an ownership check in the service. Never use `role: 'member'`: it disappears when `ADMIN_ENABLED=false`.
- Pass `user` (an `Actor`) to services, never the Elysia context.

## Roles and permissions

| Resource          | Actions                      | member | admin |
| ----------------- | ---------------------------- | ------ | ----- |
| `post`            | create, update, delete       | create | all   |
| `category`        | create, update, delete       | —      | all   |
| `file`            | delete                       | —      | all   |
| `audit`           | read                         | —      | all   |
| `user`, `session` | Better Auth admin statements | —      | all   |

`post: update/delete` means **any** post. Members edit their own posts through the ownership check.

**Change**

Add a resource or action in `src/shared/permissions.ts`, in `statements` and in the roles that get it:

```ts
export const statements = { ...defaultStatements, post: ['create', 'update', 'delete', 'publish'], ... } as const
admin: ac.newRole({ ...adminAc.statements, post: ['create', 'update', 'delete', 'publish'], ... }),
```

Check permissions in services with `can()`, after loading the resource (404 before 403):

```ts
const post = await get(id) // throws NotFoundError first
if (post.authorId !== actor.id && !can(actor, { post: ['update'] })) throw new ForbiddenError()
```

`can()` returns `false` whenever `ADMIN_ENABLED=false`, so only owners can act.

## API keys

API keys are long-lived credentials for programs: scripts, CI, server-to-server calls, customer integrations. A signed-in user creates them; the program then sends `X-Api-Key` with every request. Keys are stored hashed and shown once.

**Change**

```bash
API_KEYS_ENABLED=true
```

Create a key with a session cookie, then call a protected route with it:

```bash
curl -s -X POST localhost:3000/api/auth/api-key/create -b cookies.txt -H 'origin: http://localhost:5173' \
  -H 'content-type: application/json' -d '{"name":"ci"}'        # -> { "key": "...", "start": "...", ... }
curl -s localhost:3000/api/posts -H 'x-api-key: <key>'
```

List and revoke with `GET /api/auth/api-key/list` and `POST /api/auth/api-key/delete`.

**Verify**

```bash
API_KEYS_ENABLED=true bun test test/api-keys.test.ts
```

**Gotchas**

- Keys work on your `auth: true` routes only. Better Auth's own endpoints (`/api/auth/get-session`, ...) do not accept them, because session emulation for keys is off (Better Auth does not recommend it for production).
- For key requests `session` is `null`. Handlers that need the session object must check it.
- The plugin's per-key rate limit (10 requests a day by default) is turned off; the app-wide per-IP limiter applies. To limit keys individually, remove `rateLimit: { enabled: false }` from the `apiKey()` options and set `rateLimit: { timeWindow, maxRequests }`. A limited key is reported as invalid, so the client gets 401.

## GitHub OAuth

**Change**

1. Create an OAuth app at GitHub → Settings → Developer settings → OAuth Apps:
   - Homepage URL: `APP_URL`;
   - Authorization callback URL: `${APP_URL}/api/auth/callback/github`.
2. Set both variables:

```bash
GITHUB_CLIENT_ID=Iv1.xxxxxxxx
GITHUB_CLIENT_SECRET=xxxxxxxxxxxxxxxx
```

3. Start the flow from the frontend; Better Auth redirects back to `callbackURL` with the session cookie set:

```ts
await authClient.signIn.social({ provider: 'github', callbackURL: 'http://localhost:5173/dashboard' })
```

Without the client: `POST /api/auth/sign-in/social` with `{ "provider": "github", "callbackURL": "..." }` returns `{ "url" }` to redirect to.

**Verify**

```bash
bun test test/oauth.test.ts
```

**Gotchas**

- `callbackURL` must be on an origin listed in `CORS_ORIGINS` (Better Auth's trusted origins).
- Setting only one of the two variables stops the app with `must be set together`.

## Frontend usage

```ts
import { createAuthClient } from 'better-auth/client'

export const authClient = createAuthClient({
	baseURL: 'http://localhost:3000',
	fetchOptions: { credentials: 'include' },
})
```

`authClient.signUp.email(...)`, `authClient.signIn.email(...)`, `authClient.getSession()`, `authClient.signOut()`. Framework bindings (`better-auth/react`, `/vue`, `/svelte`) add `useSession()`. Your own routes are called with the typed Eden client (see [Client typing](client-typing.md)), also with `credentials: 'include'`.

## Regenerating auth tables

Run after adding a Better Auth plugin or upgrading Better Auth:

```bash
bun run auth:generate                 # all switchable plugins on, so every column exists
bun run db:generate --name <change>   # review the SQL
bun run db:migrate
```

## Customizing

| Change           | Where (`src/infra/auth/index.ts`)                                                                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session lifetime | `session: { expiresIn, updateAge }` (seconds)                                                                                                         |
| Password rules   | `emailAndPassword: { minPasswordLength, maxPasswordLength }`                                                                                          |
| Disable sign-up  | `emailAndPassword: { enabled: true, disableSignUp: true }`                                                                                            |
| Another provider | `socialProviders: { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }` (add both variables to `src/config/env.ts`) |
| Another plugin   | [New auth plugin](../recipes/new-auth-plugin.md) (bearer tokens, 2FA, passkeys, organizations, magic links)                                           |

## Removing

- **Turn it off:** `AUTH_ENABLED=false`. `/api/auth/*` answers 404, `auth: true` routes answer 401, `role`/`permission` routes answer 404, and `BETTER_AUTH_SECRET` is no longer required.
- **Delete it:** remove `src/infra/auth/`, `auth-routes.ts`, `auth-guard.ts`, the auth merge in `openapi.ts`, the auth tables (then `db:generate`), the users factory and seeder, `signIn`/`actingAs` in `test/helpers.ts`, the auth tests and the auth variables; then `bun remove better-auth @better-auth/api-key`.

## Troubleshooting

| Symptom                                        | Cause                                                                                                          | Fix                                                                                                                |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Signed in, but the next request has no session | The browser does not send the cookie: missing `credentials: 'include'`, or the origin is not in `CORS_ORIGINS` | Set both                                                                                                           |
| Works locally, cookie missing in production    | Frontend and API are on different sites (`SameSite=Lax`), e.g. `app.vercel.app` and `api.fly.dev`              | Serve both under one domain (`app.example.com` + `api.example.com`) or proxy the API through the frontend's domain |
| `INVALID_ORIGIN`                               | The request's `Origin` is not in `CORS_ORIGINS`                                                                | Add the frontend origin                                                                                            |
| 401 or wrong redirects behind a proxy          | `APP_URL` is not the public URL                                                                                | Set `APP_URL` to the public `https://` URL; `TRUST_PROXY=true` behind a reverse proxy                              |
| `auth:generate` cannot load the config         | Missing env (`.env`) or the CLI cannot resolve `#` imports                                                     | Run it from the repository root with the compose database up and `.env` present                                    |
| `ERROR [Better Auth]: ...` lines on stderr     | Better Auth's own logger                                                                                       | Configure the `logger` option of `betterAuth()`                                                                    |

## References

- [Better Auth: basic usage](https://www.better-auth.com/docs/basic-usage)
- [Better Auth: Drizzle adapter](https://www.better-auth.com/docs/adapters/drizzle)
- [Better Auth: admin plugin](https://www.better-auth.com/docs/plugins/admin)
- [Better Auth: API key plugin](https://www.better-auth.com/docs/plugins/api-key)
- [Better Auth: GitHub](https://www.better-auth.com/docs/authentication/github)
- [Elysia: macro](https://elysiajs.com/patterns/macro)
