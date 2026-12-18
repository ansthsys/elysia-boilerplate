# OpenAPI

The app generates an OpenAPI 3 document from its route schemas with [`@elysia/openapi`](https://elysiajs.com/plugins/openapi) and serves it with the Scalar UI. It is on by default outside production and off in production. This is core.

| Option                  | Use when                                              | You change               | Details                                      |
| ----------------------- | ----------------------------------------------------- | ------------------------ | -------------------------------------------- |
| Scalar UI (default)     | browsing and trying the API during development        | nothing                  | [How it works](#how-it-works)                |
| Disable                 | production, or you do not want public docs            | `OPENAPI_ENABLED=false`  | [Production](#production)                    |
| Export JSON for codegen | a frontend or another service generates types from it | `bun run openapi:export` | [Exporting](#exporting-and-generating-types) |

## How it works

`src/http/plugins/openapi.ts` registers the plugin when `OPENAPI_ENABLED` is true, and an empty plugin otherwise.

| Path         | Serves                              |
| ------------ | ----------------------------------- |
| `/docs`      | Scalar UI (HTML, assets from a CDN) |
| `/docs/json` | the OpenAPI document (JSON)         |

The document title is `APP_NAME` and its version is the `package.json` version. Every route schema (`body`, `query`, `params`, `response`) becomes part of the document. A `sessionCookie` security scheme is declared for cookie sessions.

## Configuration

| Variable          | Default                                          | Required | Description                     |
| ----------------- | ------------------------------------------------ | -------- | ------------------------------- |
| `OPENAPI_ENABLED` | `true` outside production, `false` in production | no       | Serves `/docs` and `/docs/json` |

## Documenting routes

**Change**

Describe each route in its hook object:

```ts
.get('/:id', async ({ params }) => ok(await PostService.get(params.id)), {
	params: IdParams,
	response: { 200: PostResponse, ...errorResponses(404) },
	detail: { summary: 'Get a post', tags: ['Posts'] },
})
```

| Field                    | Effect                                                                   |
| ------------------------ | ------------------------------------------------------------------------ |
| `detail.summary`         | one-line title of the operation                                          |
| `detail.tags`            | groups operations in the UI; a module can set them once on its instance  |
| `response`               | success schema per status, plus `errorResponses(...)` for error statuses |
| `detail: { hide: true }` | leaves the route out of the document                                     |

**Verify**

```bash
curl -s localhost:3000/docs/json | bun -e "console.log(Object.keys(JSON.parse(await Bun.stdin.text()).paths))"
```

Expected: the list of documented paths.

**Gotchas**

- A route without `response` is documented without a response schema, and the typed client cannot narrow its result.
- `errorResponses()` always adds 422, 429 and 500; pass only the extra statuses.

## Exporting and generating types

**Change**

```bash
OPENAPI_ENABLED=true bun run openapi:export
bunx openapi-typescript openapi.json -o api.d.ts
```

`openapi.json` is git-ignored. Generate it in the consumer's build, or commit it in the consumer repository. [Client typing](client-typing.md) compares this approach with Eden.

**Verify**

```bash
bun -e "console.log(JSON.parse(await Bun.file('openapi.json').text()).openapi)"
```

Expected: a version starting with `3.`.

**Gotchas**

- The export fails with `OpenAPI is disabled` when `NODE_ENV=production` and `OPENAPI_ENABLED` is not set to `true`.

## Production

Docs are off by default in production: the document lists every route and schema, and the UI loads scripts from a CDN. Turn them on with `OPENAPI_ENABLED=true` only when the API is meant to be public, or keep them behind your own access control.

## Customizing

| Change                      | Where                                                           |
| --------------------------- | --------------------------------------------------------------- |
| Path of the UI and JSON     | `path` in `src/http/plugins/openapi.ts`                         |
| Title, description, servers | `documentation.info` / `documentation.servers` in the same file |
| Another UI (Swagger UI)     | `provider: 'swagger-ui'` in the plugin options                  |

## Removing

Delete `src/http/plugins/openapi.ts`, its `.use(openapiPlugin)` line in `src/app.ts`, `scripts/openapi-export.ts` and the `openapi:export` script, remove `OPENAPI_ENABLED` from `src/config/env.ts` and `.env.example`, then run `bun remove @elysia/openapi`.

## Troubleshooting

| Symptom                              | Cause                                                       | Fix                                                         |
| ------------------------------------ | ----------------------------------------------------------- | ----------------------------------------------------------- |
| `/docs` returns 404                  | `OPENAPI_ENABLED=false`, or production without the variable | Set `OPENAPI_ENABLED=true`                                  |
| `/docs` is blank                     | A Content-Security-Policy blocks the Scalar CDN             | Allow the CDN in the policy, or drop the policy for `/docs` |
| A route is missing from the document | `detail: { hide: true }` is set                             | Remove `hide`                                               |
| Response types show as empty objects | The route has no `response` schema                          | Add `response` with the success schema                      |

## References

- [Elysia: OpenAPI plugin](https://elysiajs.com/plugins/openapi)
- [Elysia: OpenAPI patterns](https://elysiajs.com/patterns/openapi)
- [Scalar](https://github.com/scalar/scalar)
- [openapi-typescript](https://openapi-ts.dev/)
