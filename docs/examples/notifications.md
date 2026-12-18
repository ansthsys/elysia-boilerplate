# Notifications

A plain module that tells users something happened: a row they can list and mark as read, plus an optional email through the job queue. Publishing a post notifies its author. It is not a notification framework: one table, one `notify()` function, three endpoints. It is an example: remove it with the [removal recipe](../recipes/remove-an-example.md#notifications).

| Demonstrates                               | Where                                                              |
| ------------------------------------------ | ------------------------------------------------------------------ |
| A service other modules call               | `NotificationService.notify()`, used by the posts service          |
| Paginated list with an extra `meta.unread` | `NotificationListResponse` in `model.ts`, `paginated(items, meta)` |
| Ownership by filtering (404 for others)    | `markRead` in the service                                          |
| Queued email that never fails the caller   | `notify()` with `email: true`                                      |

## How it works

```mermaid
erDiagram
  users ||--o{ notifications : receives
  notifications {
    uuid id
    text user_id
    text type
    text title
    text body
    text url
    timestamptz read_at
  }
```

`notify(userId, { type, title, body, url?, email? })` inserts the row; with `email: true` it looks up the user's address and calls `queueMail(...)`. The row is the record: if the queue is not running in that process, the email is skipped with a `notification email not queued` warning and the caller's action (for example publishing a post) still succeeds.

| Channel  | How                                                                       |
| -------- | ------------------------------------------------------------------------- |
| In-app   | the `notifications` row, listed by `GET /api/notifications`               |
| Email    | `queueMail` → the `send-mail` job ([background jobs](background-jobs.md)) |
| Realtime | a WebSocket push (added by the realtime example)                          |

## Configuration

No environment variables. Emails need the background jobs example running (server with `JOBS_IN_PROCESS=true`, or `bun run worker`).

## Endpoints

All routes require a session (`auth: true`), under `/api/notifications`, tag `Notifications`.

| Method | Path        | Success                                                                                | Errors   |
| ------ | ----------- | -------------------------------------------------------------------------------------- | -------- |
| GET    | `/`         | 200, newest first; `page`, `perPage`, `unread=true`; `meta.unread` is the unread total | 401      |
| POST   | `/:id/read` | 200, the row with `readAt` set                                                         | 401, 404 |
| POST   | `/read-all` | 200 `{ data: { updated } }`                                                            | 401      |

**Change**

Notify from another module's service:

```ts
import * as NotificationService from '#modules/notifications/service'

await NotificationService.notify(comment.postAuthorId, {
	type: 'comment.created',
	title: 'New comment on your post',
	body: comment.excerpt,
	url: `${env.APP_URL}/api/posts/${comment.postId}`,
	email: true,
})
```

**Verify**

```bash
bun test test/notifications.test.ts
```

## Customizing

- **Preferences**: a `notification_preferences` table (user, type, email on/off) checked in `notify()` before queueing.
- **Digesting**: instead of one email per event, mark rows and send a daily summary from a scheduled job ([Scheduling](../guides/scheduling.md)).
- **Retention**: a scheduled job that deletes read notifications older than N days.

## Removing

Follow [Remove an example → Notifications](../recipes/remove-an-example.md#notifications). It includes the `notify(...)` call in `PostService.publish` (marked with its pointer comment). Remove the realtime example first.

## References

- [Background jobs](../guides/background-jobs.md)
- [Posts and categories](posts-categories.md)
