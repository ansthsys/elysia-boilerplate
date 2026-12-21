# Admin

Better Auth's admin plugin already manages users: list, create, set role, ban, impersonate, revoke sessions. This example adds the app-specific admin views that combine auth data with your own data: an overview of counts and a user listing with post counts. It is an example: remove it with the [removal recipe](../recipes/remove-an-example.md#admin).

| Use Better Auth (`/api/auth/admin/*`) for | Endpoint                                                   | Client method                           |
| ----------------------------------------- | ---------------------------------------------------------- | --------------------------------------- |
| List or get users                         | `GET /list-users`, `GET /get-user`                         | `authClient.admin.listUsers()`          |
| Create a user, set a password             | `POST /create-user`, `POST /set-user-password`             | `authClient.admin.createUser()`         |
| Change a role                             | `POST /set-role`                                           | `authClient.admin.setRole()`            |
| Ban or unban                              | `POST /ban-user`, `POST /unban-user`                       | `authClient.admin.banUser()`            |
| Impersonate                               | `POST /impersonate-user`, `POST /stop-impersonating`       | `authClient.admin.impersonateUser()`    |
| Sessions                                  | `POST /list-user-sessions`, `POST /revoke-user-session(s)` | `authClient.admin.revokeUserSessions()` |
| Delete a user                             | `POST /remove-user`                                        | `authClient.admin.removeUser()`         |

| Use this module (`/api/admin/*`) for  | Why                                                      |
| ------------------------------------- | -------------------------------------------------------- |
| A dashboard overview                  | combines user, post and file counts from several modules |
| A user listing enriched with app data | adds `postCount` (one query per page) to auth fields     |

Do not re-implement Better Auth's actions in your own routes.

## How it works

`src/modules/admin/service.ts` reads user counts from its repository (the `users` table) and asks other modules through their services: `PostService.countByStatus()`, `PostService.countByAuthors(ids)` and `FileService.stats()`. It also exposes `AdminService.listAdminEmails()` for notifications. There are no tables of its own.

## Configuration

No environment variables. Both routes use `role: 'admin'`: with `ADMIN_ENABLED=false` they answer 404 and are hidden from `/docs`.

## Endpoints

| Method | Path                  | Guard           | Success                                                                                                               | Errors        |
| ------ | --------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------- | ------------- |
| GET    | `/api/admin/overview` | `role: 'admin'` | 200 `{ users: { total, admins, banned }, posts: { draft, pending_review, published }, files: { total, totalBytes } }` | 401, 403, 404 |
| GET    | `/api/admin/users`    | `role: 'admin'` | 200, paginated `{ id, name, email, role, banned, createdAt, postCount }`; `q` matches name or email                   | 401, 403, 404 |

**Change**

Call Better Auth's admin endpoints from a frontend with the admin client plugin:

```ts
import { adminClient } from 'better-auth/client/plugins'

const authClient = createAuthClient({ baseURL, fetchOptions: { credentials: 'include' }, plugins: [adminClient()] })
await authClient.admin.setRole({ userId, role: 'admin' })
```

**Verify**

```bash
curl -s localhost:3000/api/admin/overview -b admin-cookies.txt
```

Expected: the counts JSON for an admin session, 403 for a member.

## Customizing

- Add a count: add a service function in the owning module (as `countByStatus` in posts) and call it from `AdminService.overview()`.
- Different admin roles: change `role: 'admin'` to a `permission` guard and grant it in `src/shared/permissions.ts`.

## Removing

Follow [Remove an example → Admin](../recipes/remove-an-example.md#admin). The posts digest job uses `AdminService.listAdminEmails()`; remove or rewire it first.

## Troubleshooting

| Symptom                  | Cause                    | Fix                                                                                        |
| ------------------------ | ------------------------ | ------------------------------------------------------------------------------------------ |
| 404 on `/api/admin/*`    | `ADMIN_ENABLED=false`    | Enable admin                                                                               |
| 403 for your own account | Your role is not `admin` | `bun run db:seed users` gives a demo admin; or `POST /api/auth/admin/set-role` as an admin |

## References

- [Better Auth: admin plugin](https://www.better-auth.com/docs/plugins/admin)
- [Auth guide](../guides/auth.md)
