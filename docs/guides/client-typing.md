# Client typing

A frontend gets the API's types either from the backend source through [Eden Treaty](https://elysiajs.com/eden/overview) (`treaty<App>`) or from the generated OpenAPI document. Four project setups are supported and checked on every change to this boilerplate. This is core.

| Setup        | Types come from                                          | Use when                                                   | You change                                             |
| ------------ | -------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------ |
| Workspace    | `elysia-boilerplate/client` as a workspace package       | backend and frontend live in one Bun monorepo              | [root `package.json`, frontend dependency](#workspace) |
| Side by side | `../be/src/client.ts` through `paths`                    | two folders next to each other, no workspace               | [frontend `tsconfig.json`](#side-by-side)              |
| Package      | `elysia-boilerplate` installed with `file:` or a git URL | the frontend installs the backend as a dependency          | [frontend `package.json`](#package)                    |
| OpenAPI      | `openapi.json` → `openapi-typescript`                    | the frontend does not use Eden, or is not TypeScript-first | [codegen step](#openapi)                               |

## How it works

`src/client.ts` exports types only, so importing it never pulls server code into a frontend bundle:

| Import                      | Exports                                                                                                                                                                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `elysia-boilerplate/client` | `App` (the app type for `treaty<App>`) and every type from `./shared`                                                                                                                                                            |
| `elysia-boilerplate/shared` | client-safe values and types: `ErrorCode`, `ErrorBody`, `PAGINATION`, `PaginationMeta`, `pageMeta`, `pageWindow`, and the permission table (`statements`, `ac`, `roles`, `Role`, `Permissions`, `DEFAULT_ROLE`, `hasPermission`) |

Both paths are declared in `package.json#exports`. Tests use the same client bound to the app instance (`test/helpers.ts`), so no server or port is needed.

## Configuration

No environment variables.

## Workspace

**Change**

Root `package.json`:

```json
{ "private": true, "workspaces": ["be", "fe"] }
```

`fe/package.json` depends on `"elysia-boilerplate": "workspace:*"`, `@elysia/eden` and the same `elysia` version as the backend. Then:

```ts
import { treaty } from '@elysia/eden'
import type { App } from 'elysia-boilerplate/client'

export const api = treaty<App>('localhost:3000', { fetch: { credentials: 'include' } })
```

**Verify**

```bash
bun install && bunx tsc --noEmit -p fe
```

## Side by side

**Change**

`fe/tsconfig.json`, with `bun install` run in both folders and `@types/bun` in the frontend's dev dependencies:

```json
"paths": {
	"elysia-boilerplate/client": ["../be/src/client.ts"],
	"elysia": ["./node_modules/elysia"]
}
```

The `elysia` entry makes the backend source use the frontend's copy, so the two type trees match. Import as in the workspace setup.

**Verify**

```bash
cd fe && bunx tsc --noEmit -p .
```

## Package

**Change**

`fe/package.json`:

```json
"dependencies": { "elysia-boilerplate": "file:../be", "@elysia/eden": "1.4.10", "elysia": "1.4.32" }
```

A git URL (`github:you/your-api`) works the same way. Import as in the workspace setup.

**Verify**

```bash
cd fe && bun install && bunx tsc --noEmit -p .
```

## OpenAPI

**Change**

```bash
OPENAPI_ENABLED=true bun run openapi:export
bunx openapi-typescript@7 openapi.json -o fe/src/api.d.ts
```

```ts
import type { paths } from './api'

type Health = paths['/health']['get']['responses']['200']['content']['application/json']
```

Use the types with `fetch` or a client such as [openapi-fetch](https://openapi-ts.dev/openapi-fetch/). See [OpenAPI](openapi.md) for the export.

**Verify**

```bash
cd fe && bunx tsc --noEmit -p .
```

**Gotchas**

- Regenerate `api.d.ts` after every API change; nothing checks it is current.

## Shared rules

| Rule                                                                 | Why                                                                         |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| One `elysia` version on both sides (`1.4.32`)                        | Two copies produce incompatible types and `any`                             |
| `"moduleResolution": "bundler"` and `"strict": true` in the frontend | Resolves `exports` and the backend's `#` imports; keeps literal types       |
| `@types/bun` in the frontend's dev dependencies (side by side)       | The backend source uses Bun globals and is type-checked as frontend source  |
| `credentials: 'include'` in the client's `fetch` options             | Sends the session cookie cross-origin; the origin must be in `CORS_ORIGINS` |
| `import type` for `App`                                              | Keeps server code out of the bundle                                         |

## Customizing

- Add types for consumers: export them from `src/shared/` (values must be client-safe) or add a `type` export to `src/client.ts`.
- Each route's `response` schema decides what the client sees; a route without one returns `unknown` data.

## Troubleshooting

| Symptom                                                        | Cause                                                       | Fix                                                                        |
| -------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| `Type instantiation is excessively deep and possibly infinite` | A very large app type, or two `elysia` copies               | Use one `elysia` version; in side by side, keep the `elysia` `paths` entry |
| `api.health` is `any`                                          | The frontend resolves a different `elysia` than the backend | Align versions, then `paths: { "elysia": ["./node_modules/elysia"] }`      |
| Everything is `any` after an Elysia upgrade                    | The frontend still has the old `elysia` or `@elysia/eden`   | Upgrade both packages in the frontend to the backend's versions            |
| `Cannot find name 'Bun'` (side by side)                        | `@types/bun` missing in the frontend                        | `bun add -d @types/bun`                                                    |

## References

- [Eden Treaty](https://elysiajs.com/eden/treaty/overview)
- [Elysia: end-to-end type safety](https://elysiajs.com/eden/overview)
- [openapi-typescript](https://openapi-ts.dev/)
- [TypeScript: package.json exports](https://www.typescriptlang.org/docs/handbook/modules/reference.html#packagejson-exports)
