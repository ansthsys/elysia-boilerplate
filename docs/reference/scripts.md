# Scripts

Every `package.json` script, run with `bun run <script>` (`bun test` runs the tests directly).

| Script           | Command                                                                                                                                                | Purpose                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `dev`            | `bun --watch src/index.ts`                                                                                                                             | Start the server and restart on file changes                                                           |
| `start`          | `bun dist/index.js`                                                                                                                                    | Start the built server from `dist/`                                                                    |
| `worker`         | `bun src/worker.ts`                                                                                                                                    | Run the background job workers without the HTTP server (example; in the image: `bun dist/worker.js`)   |
| `build`          | `bun build --target=bun --minify --sourcemap=linked --outdir=dist --root=src src/index.ts src/worker.ts src/infra/db/migrate.ts src/infra/db/seed.ts`  | Bundle the server, worker, migration and seed entries into `dist/`                                     |
| `typecheck`      | `tsc --noEmit`                                                                                                                                         | Type-check `src`, `test`, `scripts` and `docs/snippets`                                                |
| `lint`           | `biome check .`                                                                                                                                        | Lint and check formatting                                                                              |
| `format`         | `biome check --write .`                                                                                                                                | Apply formatting and safe lint fixes                                                                   |
| `test`           | `bun test`                                                                                                                                             | Run the test suite with `.env.test`                                                                    |
| `db:generate`    | `drizzle-kit generate`                                                                                                                                 | Generate a SQL migration from schema changes into `drizzle/`                                           |
| `db:migrate`     | `bun src/infra/db/migrate.ts`                                                                                                                          | Apply pending migrations (in the image: `bun dist/infra/db/migrate.js`)                                |
| `db:seed`        | `bun src/infra/db/seed.ts`                                                                                                                             | Run all seeders, or the named ones (`bun run db:seed users`); refused in production without `--force`  |
| `db:studio`      | `drizzle-kit studio`                                                                                                                                   | Browse the database in Drizzle Studio                                                                  |
| `auth:generate`  | `ADMIN_ENABLED=true API_KEYS_ENABLED=true bunx --bun auth@1.7.30 generate --config src/infra/auth/index.ts --output src/infra/db/schema/auth.ts --yes` | Regenerate the Better Auth tables (all plugins on), then run `db:generate`                             |
| `openapi:export` | `bun scripts/openapi-export.ts`                                                                                                                        | Write the OpenAPI document to `openapi.json` (git-ignored)                                             |
| `mail:test`      | `bun scripts/send-test-mail.ts`                                                                                                                        | Send a test email: `bun run mail:test you@example.com` (Mailpit in development)                        |
| `init`           | `bun scripts/init.ts`                                                                                                                                  | Turn a template copy into your project; removes itself when done                                       |
| `prepare`        | `husky`                                                                                                                                                | Runs on `bun install`; points git at the hooks in `.husky/`                                            |
| `vercel-build`   | `bun run build`                                                                                                                                        | Build step on Vercel, so `server.ts` can re-export `dist/index.js` ([Vercel](../deployment/vercel.md)) |

## Git hooks

`.husky/pre-commit` runs `lint-staged`, which runs `biome check --write` on the staged files only (config: `lint-staged` in `package.json`). Fixes are staged with the commit; a lint error that Biome cannot fix stops the commit. Unstaged lines of a partially staged file are set aside while the hook runs and restored after, so they are never committed.

Typecheck and tests are not in the hook, to keep commits fast; CI runs them on every pull request.

**Gotchas**

- Skip the hook for one commit with `git commit --no-verify`, or for a shell with `HUSKY=0`.
- Hooks are installed by `prepare` on `bun install`. Without a `.git` folder (Docker builds, archives) husky prints a notice and does nothing.
- To remove the hook: `bun remove husky lint-staged`, `bun pm pkg delete scripts.prepare lint-staged`, delete `.husky/`, and run `git config --unset core.hooksPath`.
