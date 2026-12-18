# Scripts

Every `package.json` script, run with `bun run <script>` (`bun test` runs the tests directly).

| Script           | Command                                                                                  | Purpose                                                          |
| ---------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `build`          | `bun build --target=bun --minify --sourcemap=linked --outdir=dist --root=src src/app.ts` | Bundle the app into `dist/`                                      |
| `typecheck`      | `tsc --noEmit`                                                                           | Type-check `src`, `test`, `scripts` and `docs/snippets`          |
| `lint`           | `biome check .`                                                                          | Lint and check formatting                                        |
| `format`         | `biome check --write .`                                                                  | Apply formatting and safe lint fixes                             |
| `test`           | `bun test`                                                                               | Run the test suite with `.env.test`                              |
| `openapi:export` | `bun scripts/openapi-export.ts`                                                          | Write the OpenAPI document to `openapi.json` (git-ignored)       |
| `init`           | `bun scripts/init.ts`                                                                    | Turn a template copy into your project; removes itself when done |
