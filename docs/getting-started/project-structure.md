# Project structure

The layout separates HTTP concerns, infrastructure clients and business modules. The folders you work in daily are `src/modules`, `src/infra` and `test`.

## Layout

```text
.
├── .agents/skills/{elysiajs-v1,elysiajs}/
├── .claude/skills -> ../.agents/skills
├── .commandcode/skills -> ../.agents/skills
├── .github/
│   ├── dependabot.yml
│   ├── pull_request_template.md   (maintainer)
│   ├── ISSUE_TEMPLATE/            (maintainer)
│   └── workflows/{ci.yml, maintainer.yml (maintainer)}
├── .husky/pre-commit
├── docker/postgres-init.sql
├── docs/
│   ├── snippets/*.ts
│   └── upgrading/_template.md     (maintainer)
├── drizzle/
├── scripts/
│   ├── init.ts, openapi-export.ts, send-test-mail.ts
│   └── codemod-check.ts, check-consumers.ts, remove-examples.sh, upgrade-rehearsal.sh   (maintainer)
├── src/
│   ├── app.ts            composition root
│   ├── index.ts          server entry
│   ├── worker.ts         standalone worker entry (example: jobs)
│   ├── client.ts         type-only exports for consumers
│   ├── config/env.ts
│   ├── http/
│   │   ├── errors.ts
│   │   ├── responses.ts
│   │   ├── schemas/{envelope,pagination,params}.ts
│   │   └── plugins/{security-headers,request-logger,error-handler,cors,rate-limit,openapi,auth-routes,auth-guard}.ts
│   ├── infra/
│   │   ├── logger.ts
│   │   ├── db/{client,migrate,seed,typebox}.ts, schema/, factories/, seeders/
│   │   ├── auth/{index,access}.ts
│   │   ├── mail.ts
│   │   ├── storage.ts
│   │   ├── boss.ts       (example: jobs)
│   │   └── redis.ts      (example: cache)
│   ├── mail/             templates
│   ├── jobs/             (example: jobs)
│   ├── modules/<name>/{index,model,service,repository}.ts
│   └── shared/{index,errors,permissions,pagination}.ts
├── test/{setup.ts, helpers.ts, helpers/, fixtures/, consumers/ (maintainer), *.test.ts}
├── upgrades/                      (maintainer)
├── AGENTS.md, CLAUDE.md, skills-lock.json
├── README.md, LICENSE
├── CHANGELOG.md, CONTRIBUTING.md, SECURITY.md, SUPPORT.md, CODE_OF_CONDUCT.md   (maintainer)
├── Dockerfile, .dockerignore, docker-compose.yml, compose.prod.yml
├── vercel.json, server.ts
├── biome.json, tsconfig.json, bunfig.toml, drizzle.config.ts
└── .env.example, .env.test.example, .env.production.example, .gitignore
```

`(maintainer)` files keep this repository healthy; `bun run init` removes them from your project.

## Folder roles

| Folder               | Role                                                                                  | Add code here when                                    |
| -------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `src/modules/<name>` | One feature: controller, model, service, repository                                   | you add an endpoint group                             |
| `src/http`           | Error model, response envelope, shared schemas and Elysia plugins                     | behavior applies to every route                       |
| `src/infra`          | Configured clients of official libraries (database, auth, mail, storage)              | you add or reconfigure an external service            |
| `src/shared`         | Code that is also safe to import from a client (error codes, permissions, pagination) | a browser or another service needs the same constants |
| `src/mail`           | Pure email templates returning subject, text and HTML                                 | you add an email                                      |
| `src/jobs`           | Background job handlers (example)                                                     | you add a job                                         |
| `src/config`         | Environment parsing and validation                                                    | you add a variable                                    |
| `test`               | Tests, helpers and subprocess fixtures                                                | you add behavior worth guarding                       |
| `drizzle`            | Generated SQL migrations                                                              | never by hand; run the generate script                |
| `docs`               | The manual; snippets in `docs/snippets` are type-checked                              | you change behavior or add a feature                  |
| `docker`             | Files mounted into the development compose services                                   | a compose service needs an init file                  |
| `.agents/skills`     | Skills for AI agents                                                                  | you add or update a skill                             |

## Import aliases

`package.json#imports` maps `#app`, `#shared` and `#*` to `src/`. Inside `src/`, `test/` and `scripts/`, import other `src` files with the alias, for example `#http/errors`. Use relative imports only inside the same module folder.

A folder index must be imported explicitly, for example `#infra/auth/index`, because `#*` resolves to `./src/*.ts`.

## Customizing

- Add a module with the [new module recipe](../recipes/new-module.md).
- Remove an example with the [removal recipe](../recipes/remove-an-example.md); core folders stay.

## References

- [Elysia best practices](https://elysiajs.com/essential/best-practice.html)
- [Node.js package `imports`](https://nodejs.org/api/packages.html#subpath-imports)
