# Audit log

Records who changed what and when, for support, security reviews and compliance. Services call `AuditService.record()` after a change succeeds; admins query the entries. It is an example: remove it with the [removal recipe](../recipes/remove-an-example.md#audit-log).

| Action             | Recorded by              | Metadata                            |
| ------------------ | ------------------------ | ----------------------------------- |
| `post.updated`     | `PostService.update`     | `{ fields: [changed field names] }` |
| `post.deleted`     | `PostService.remove`     | —                                   |
| `post.published`   | `PostService.publish`    | —                                   |
| `category.created` | `CategoryService.create` | —                                   |
| `category.updated` | `CategoryService.update` | `{ fields: [...] }`                 |
| `category.deleted` | `CategoryService.remove` | —                                   |

Action names follow `<resource>.<verb>` in the past tense.

## How it works

`audit_logs(id, actor_id → users (set null), action, resource_type, resource_id, metadata jsonb, created_at)` with indexes on `(resource_type, resource_id)`, `actor_id` and `created_at`. Rows are immutable: there is no `updated_at`.

`record()` runs **after** the change succeeded. If writing the entry fails, it logs `audit entry not recorded` (warn) and the request still succeeds. This favors availability; the [transactional variant](#customizing) favors completeness.

## Configuration

No environment variables. The endpoint uses `permission: { audit: ['read'] }` (admins), so it answers 404 and is hidden when `ADMIN_ENABLED=false`.

## Endpoints

| Method | Path         | Guard                             | Success                                                                   | Errors        |
| ------ | ------------ | --------------------------------- | ------------------------------------------------------------------------- | ------------- |
| GET    | `/api/audit` | `permission: { audit: ['read'] }` | 200, newest first; `page`, `perPage`, `actorId`, `resourceType`, `action` | 401, 403, 404 |

**Change**

Record from a service, after the write:

```ts
import * as AuditService from '#modules/audit/service'

await repository.update(id, input)
await AuditService.record(actor, 'invoice.updated', { type: 'invoice', id }, { fields: Object.keys(input) })
```

**Verify**

```bash
bun test test/audit.test.ts
```

**Gotchas**

- Never store secrets, tokens, passwords or full request bodies in `metadata`; store field names or ids.
- Pass `null` as the actor for system actions (jobs, scripts).
- Reads are not recorded.

## Retention

A scheduled purge with pg-boss keeps the table small:

```ts
await boss.createQueue('audit-purge')
await boss.work('audit-purge', async () => {
	await db.delete(auditLogs).where(lt(auditLogs.createdAt, new Date(Date.now() - 365 * 86_400_000)))
})
await boss.schedule('audit-purge', '0 4 * * *', null, { tz: 'UTC' })
```

## Customizing

**Transactional variant**: write the entry in the same transaction as the change, so neither exists without the other. Move the insert into the repository function that performs the change:

```ts
await db.transaction(async (tx) => {
	const [row] = await tx.update(posts).set(input).where(eq(posts.id, id)).returning()
	await tx.insert(auditLogs).values({ actorId, action: 'post.updated', resourceType: 'post', resourceId: id })
	return row
})
```

The request then fails if the entry cannot be written.

## Removing

Follow [Remove an example → Audit log](../recipes/remove-an-example.md#audit-log).

## References

- [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)
- [Background jobs](../guides/background-jobs.md)
