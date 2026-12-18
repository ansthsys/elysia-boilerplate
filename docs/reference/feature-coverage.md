# Feature coverage

Every Elysia capability and boilerplate feature has a status: **core** (always present), **example** (removable), **docs** (documented, not wired) or **excluded** (not supported, with the reason).

| Area | Feature | Status | Where | Test | Docs | Opt-out |
| ---- | ------- | ------ | ----- | ---- | ---- | ------- |

## Pending rows

<!-- Rows added by issues before #38; #38 merges them into the table. -->

| Core | Environment configuration | core | src/config/env.ts | test/env.test.ts | docs/reference/env-vars.md | — |
| Core | Validation (TypeBox via t) | core | src/http/schemas, modules/*/model.ts | test/error-handler.test.ts | docs/guides/validation-and-errors.md | — |
| Core | Error handling | core | src/http/plugins/error-handler.ts | test/error-handler.test.ts | docs/guides/validation-and-errors.md | replace plugin |
| Core | Logging (pino, request id) | core | src/infra/logger.ts, src/http/plugins/request-logger.ts | test/request-logger.test.ts | docs/guides/logging.md | LOG_LEVEL=silent |
| Docs-only | OpenTelemetry / Sentry | docs | docs/guides/logging.md | — | docs/guides/logging.md | add the plugin |
