# Validation and errors

Every response uses one envelope: `{ data }` on success and `{ error }` on failure. Services throw typed error classes, and a global error handler turns them into the error envelope with the right status. This is core; every module relies on it.

| Option                  | Use when                                          | You change                           | Details                                       |
| ----------------------- | ------------------------------------------------- | ------------------------------------ | --------------------------------------------- |
| Throw an error class    | A rule fails in a service                         | `throw new NotFoundError('Post')`    | [Throwing errors](#throwing-errors)           |
| Validate with `t`       | Input must have a shape                           | `body`, `query`, `params` on a route | [Validation](#validation)                     |
| Field error             | A referenced id in the body does not exist        | `UnprocessableError.field(...)`      | [Field errors](#field-errors)                 |
| Document error statuses | A route can fail with statuses beyond the default | `response: { ...errorResponses() }`  | [OpenAPI error models](#openapi-error-models) |

## How it works

```mermaid
flowchart LR
  R[Request] --> V{Schema valid?}
  V -- no --> E[errorHandler]
  V -- yes --> H[Handler / service]
  H -- throws AppError --> E
  H -- returns --> OK["{ data }"]
  E --> ERR["{ error: { code, message, details? } }"]
```

`src/http/plugins/error-handler.ts` registers a global `onError` hook. It checks the error with `instanceof`:

| Error                                                       | Status       | Code                     |
| ----------------------------------------------------------- | ------------ | ------------------------ |
| `AppError` subclass                                         | its `status` | its `code`               |
| Elysia `ValidationError`                                    | 422          | `VALIDATION_ERROR`       |
| Elysia `NotFoundError` (no route)                           | 404          | `NOT_FOUND`              |
| Elysia `ParseError` (malformed body)                        | 400          | `BAD_REQUEST`            |
| Elysia `InvalidFileType` (`fileType()`, `t.File({ type })`) | 415          | `UNSUPPORTED_MEDIA_TYPE` |
| anything else                                               | 500          | `INTERNAL_ERROR`         |

Unknown errors always answer `Internal server error`. The original message never reaches the client.

## Configuration

No environment variables.

## Envelopes

**Success**

```json
{ "data": { "id": "0193...", "title": "Hello" } }
```

**Paginated**

```json
{ "data": [{ "id": "0193..." }], "meta": { "page": 1, "perPage": 20, "total": 42, "totalPages": 3 } }
```

**Error**

```json
{
	"error": {
		"code": "VALIDATION_ERROR",
		"message": "Invalid request",
		"details": [{ "path": "/title", "message": "Expected string length >= 1" }],
		"requestId": "01J..."
	}
}
```

Build success bodies with `ok(data)` and `paginated(items, meta)` from `#http/responses`. `pageMeta(query, total)` from `#shared` computes `meta`; `pageWindow(query)` gives the `limit` and `offset` for the query.

## Error codes

| Code                     | Status | Raised by                                                                             |
| ------------------------ | ------ | ------------------------------------------------------------------------------------- |
| `BAD_REQUEST`            | 400    | `BadRequestError`, malformed request body                                             |
| `UNAUTHORIZED`           | 401    | `UnauthorizedError`                                                                   |
| `FORBIDDEN`              | 403    | `ForbiddenError`                                                                      |
| `NOT_FOUND`              | 404    | `NotFoundError`, unknown routes                                                       |
| `CONFLICT`               | 409    | `ConflictError`                                                                       |
| `PAYLOAD_TOO_LARGE`      | 413    | `PayloadTooLargeError`                                                                |
| `UNSUPPORTED_MEDIA_TYPE` | 415    | `UnsupportedMediaTypeError`, upload content checks (`fileType()`, `t.File({ type })`) |
| `VALIDATION_ERROR`       | 422    | schema validation, `UnprocessableError`                                               |
| `RATE_LIMITED`           | 429    | the rate limiter                                                                      |
| `INTERNAL_ERROR`         | 500    | any other error; the message is always `Internal server error`                        |
| `SERVICE_UNAVAILABLE`    | 503    | `ServiceUnavailableError`                                                             |

`ErrorCode` and the `ErrorBody` type are exported from `#shared`, which is safe to import in a frontend.

## Throwing errors

**Change**

Import the class from `#http/errors` and throw it from a service:

```ts
throw new BadRequestError('Cannot publish a draft without a body')
throw new UnauthorizedError()
throw new ForbiddenError()
throw new NotFoundError('Post') // "Post not found"
throw new ConflictError('Slug already taken')
throw new PayloadTooLargeError()
throw new UnsupportedMediaTypeError('Only PNG and JPEG are accepted')
throw new ServiceUnavailableError()
```

**Verify**

```bash
curl -s localhost:3000/nope
```

Expected: `{"error":{"code":"NOT_FOUND","message":"Route not found",...}}` with status 404.

**Gotchas**

- Services throw; they never build a response or set a status.
- Load the resource first, then check ownership or permission: **404 before 403**. Otherwise a 403 tells a stranger the resource exists.
- Repositories return rows or `undefined` and never throw `AppError`.

## Validation

**Change**

Declare schemas with `t` from `elysia` on the route. Elysia validates before the handler runs and the error handler answers 422 with one `details` entry per problem:

```ts
.get('/', ({ query }) => ..., { query: PageQuery })
.get('/:id', ({ params }) => ..., { params: IdParams })
.post('/', ({ body }) => ..., { body: t.Object({ title: t.String({ minLength: 1 }) }) })
```

| Schema              | From                       | Shape                                                         |
| ------------------- | -------------------------- | ------------------------------------------------------------- |
| `PageQuery`         | `#http/schemas/pagination` | optional `page` ≥ 1 (default 1), `perPage` 1–100 (default 20) |
| `IdParams`          | `#http/schemas/params`     | `id` as UUID, for app tables                                  |
| `TextIdParams`      | `#http/schemas/params`     | `id` as 1–255 characters, for text ids such as auth tables    |
| `Ok(schema)`        | `#http/schemas/envelope`   | `{ data }`                                                    |
| `Paginated(schema)` | `#http/schemas/envelope`   | `{ data: [], meta }`                                          |

**Verify**

```bash
curl -s -X POST localhost:3000/api/posts -H 'content-type: application/json' -d '{"title":""}'
```

Expected: status 422 and `details[0].path` equal to `/title`.

**Gotchas**

- Query and path values arrive as strings. `t.Integer` and `t.Number` coerce `"2"` to `2`; `t.String` does not.
- Elysia 1.4 limitation: a constraint error on a coerced number in the query or path (`?page=0` against `minimum: 1`) has an empty `path`; the `message` still names the rule. Type errors (`?page=abc`) and body errors keep their path. Elysia 2 reports it.
- Import `t` only from `elysia`.

## Field errors

When a body references an id that does not exist, answer 422 on that field, not 404. The route exists; the input is wrong.

```ts
const category = await categories.findById(input.categoryId)
if (!category) throw UnprocessableError.field('categoryId', 'Category does not exist')
```

The response carries `details: [{ "path": "/categoryId", "message": "Category does not exist" }]`.

## OpenAPI error models

`errorResponses(...statuses)` from `#http/schemas/envelope` returns one error schema per status, for the route's `response` map. 422, 429 and 500 are always included because any route can produce them.

```ts
{ response: { 200: PostResponse, ...errorResponses(401, 403, 404) }, detail: { summary: 'Update a post' } }
```

## Customizing

To change the envelope shape, change these files together:

| File                                | Holds                                |
| ----------------------------------- | ------------------------------------ |
| `src/shared/errors.ts`              | `ErrorCode` and the `ErrorBody` type |
| `src/http/errors.ts`                | error classes                        |
| `src/http/responses.ts`             | `ok`, `paginated`                    |
| `src/http/schemas/envelope.ts`      | `Ok`, `Paginated`, `errorResponses`  |
| `src/http/plugins/error-handler.ts` | the mapping from errors to bodies    |

A new error code needs an entry in `ErrorCode`, a class in `src/http/errors.ts` and a status in `errorResponses`.

## Troubleshooting

| Symptom                                     | Cause                                                                    | Fix                                                                                                    |
| ------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `Type instantiation is excessively deep`    | `createInsertSchema(...)` spread into `t.Object`                         | Assign it to a variable first, or nest it in `t.Pick`                                                  |
| A refined column loses its constraints      | The refinement was passed as an object                                   | Pass a function: `title: (schema) => t.String({ ...schema, maxLength: 200 })`                          |
| A query number fails with `Expected number` | The field uses `t.String` or a custom schema                             | Use `t.Integer` or `t.Number`                                                                          |
| `details[0].path` is `""` for `?page=0`     | Elysia 1.4 drops the path for constraint errors on coerced query numbers | Known limitation; read `message`, or validate the range in the service with `UnprocessableError.field` |
| A 500 hides the real cause                  | Unknown errors are never returned to the client                          | Read the server log for the original error                                                             |

## References

- [Elysia: validation](https://elysiajs.com/essential/validation)
- [Elysia: error handling](https://elysiajs.com/patterns/error-handling)
- [TypeBox](https://github.com/sinclairzx81/typebox)
