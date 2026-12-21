# Auth

Full guide: [Auth](../../../../docs/guides/auth.md). Better Auth runs at `/api/auth`; the instance is `auth` from `#infra/auth/index`.

## Guarding a route

`.use(authGuard)` from `#http/plugins/auth-guard`, then one option per route:

| Option                             | Handler gets      | Fails with                                     |
| ---------------------------------- | ----------------- | ---------------------------------------------- |
| `auth: true`                       | `user`, `session` | 401 without a session or valid API key         |
| `role: 'admin'`                    | `user`, `session` | 401 / 403; 404 and hidden when admin is off    |
| `permission: { post: ['delete'] }` | `user`, `session` | 401 / 403; 404 and hidden when admin is off    |

- Member actions use `auth: true` plus an ownership check in the service; never `role: 'member'`.
- Pass `user` (an `Actor`) to services, never the Elysia context.

## Permissions

- Statements and roles live in `src/shared/permissions.ts` (client-safe, built with Better Auth's `createAccessControl`).
- Add the resource and actions to `statements`, then to each role that gets them.
- In services: `can(actor, { post: ['update'] })` from `#infra/auth/access`; it is `false` for everything when `ADMIN_ENABLED=false`.
- `post: ['update']` means **any** post; owners pass through the ownership check instead.

## Switches

| Variable           | Default | Off means                                             |
| ------------------ | ------- | ----------------------------------------------------- |
| `AUTH_ENABLED`     | `true`  | `/api/auth` is 404, `auth` routes 401, admin routes 404 |
| `ADMIN_ENABLED`    | `true`  | roles, permissions and admin endpoints disappear (404) |
| `API_KEYS_ENABLED` | `false` | `x-api-key` is ignored                                |
| `GITHUB_CLIENT_*`  | unset   | GitHub sign-in is not offered                         |

Full matrix: [Auth → Behavior matrix](../../../../docs/guides/auth.md#behavior-matrix).

## Changing Better Auth

- New plugin: [New auth plugin](../../../../docs/recipes/new-auth-plugin.md).
- Tables come from `bun run auth:generate`, then `bun run db:generate`; never edit `src/infra/db/schema/auth.ts` by hand.
- The user type is Better Auth's `User` (`import type { User } from 'better-auth'`).
