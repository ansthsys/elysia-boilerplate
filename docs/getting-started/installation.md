# Installation

Create a project from the template, initialize it, start the local services and run the server. This page covers the core setup; every optional feature has its own page.

| Option          | Use when                  | You change      | Details                                                             |
| --------------- | ------------------------- | --------------- | ------------------------------------------------------------------- |
| GitHub CLI      | you work in a terminal    | nothing         | [Create with the GitHub CLI](#create-with-the-github-cli)           |
| Template button | you prefer the browser    | nothing         | [Create with the template button](#create-with-the-template-button) |
| `git clone`     | you cannot use a template | the Git history | [Create with git clone](#create-with-git-clone)                     |

## How it works

```mermaid
flowchart LR
  A[Template copy] --> B[bun install]
  B --> C[bun run init]
  C --> D[docker compose up -d]
  D --> M[bun run db:migrate]
  M --> E[bun dev]
```

`bun run init` removes the maintainer files, renames the package and creates `.env` and `.env.test`. `docker compose up -d` starts the development services and `bun run db:migrate` creates the tables.

## Prerequisites

| Tool       | Version         | Used for                                        |
| ---------- | --------------- | ----------------------------------------------- |
| Bun        | 1.3 or newer    | runtime, package manager, test runner           |
| Docker     | with Compose v2 | PostgreSQL, Mailpit and the optional S3 service |
| GitHub CLI | any             | only for the `gh repo create` option            |

## Configuration

Docker Compose reads these optional variables from your shell or a `.env` file next to `docker-compose.yml`. They only move host ports.

| Variable             | Default | Required | Description                                          |
| -------------------- | ------- | -------- | ---------------------------------------------------- |
| `POSTGRES_PORT`      | `5432`  | no       | Host port for PostgreSQL                             |
| `MAILPIT_SMTP_PORT`  | `1025`  | no       | Host port for the Mailpit SMTP server                |
| `MAILPIT_UI_PORT`    | `8025`  | no       | Host port for the Mailpit web UI                     |
| `MINIO_PORT`         | `9000`  | no       | Host port for the S3 API (profile `s3`)              |
| `MINIO_CONSOLE_PORT` | `9001`  | no       | Host port for the S3 console (profile `s3`)          |
| `REDIS_PORT`         | `6379`  | no       | Host port for Redis (profile `redis`, cache example) |

Application variables are described in [Configuration](configuration.md).

## Create with the GitHub CLI

**Change**

```bash
gh repo create my-app --template ansthsys/elysia-boilerplate --private --clone
cd my-app
bun install
bun run init
```

**Verify**

```bash
ls CONTRIBUTING.md scripts/init.ts
```

Expected: `No such file or directory` for both files.

**Gotchas**

- `bun run init` asks for the project name and accepts lowercase npm-style names only.
- The script deletes itself after it finishes, so it runs once.

## Create with the template button

**Change**

Open the repository on GitHub, choose **Use this template**, create your repository, then:

```bash
git clone <your-repository-url> my-app
cd my-app
bun install
bun run init
```

**Verify**

```bash
grep '"name"' package.json
```

Expected: your project name.

## Create with git clone

**Change**

```bash
git clone https://github.com/ansthsys/elysia-boilerplate.git my-app
cd my-app
rm -rf .git && git init
bun install
bun run init
```

**Gotchas**

- Skipping `rm -rf .git && git init` keeps the boilerplate history and its `origin` remote.

## Start the services and the server

**Change**

```bash
docker compose up -d
bun run db:migrate
bun dev
```

| Service                       | URL or port                                      | Started by                                   |
| ----------------------------- | ------------------------------------------------ | -------------------------------------------- |
| API                           | `http://localhost:3000`                          | `bun dev`                                    |
| PostgreSQL                    | `localhost:5432`, databases `app` and `app_test` | `docker compose up -d`                       |
| Mailpit UI                    | `http://localhost:8025`                          | `docker compose up -d`                       |
| Mailpit SMTP                  | `localhost:1025`                                 | `docker compose up -d`                       |
| S3-compatible API and console | `localhost:9000`, `localhost:9001`               | `docker compose --profile s3 up -d minio`    |
| Redis (cache example)         | `localhost:6379`                                 | `docker compose --profile redis up -d redis` |

**Verify**

```bash
docker compose ps
```

Expected: `postgres` is `healthy` and `mailpit` is `running`. With `bun dev` running, `curl -s localhost:3000/api/posts` answers 200 with an empty list; a 500 means the migrations were not applied.

**Gotchas**

- Data lives in the named volumes `postgres_data` and `minio_data`. It survives `docker compose down` and image rebuilds.
- The cache example keeps Redis data (append-only file) in the named volume `redis_data`.
- `docker compose down -v` deletes those volumes and all their data.
- The `app_test` database is created on the first start of an empty `postgres_data` volume only.

## Customizing

- Change host ports with the variables in [Configuration](#configuration) when a port is taken.
- Application settings go in `.env`; see [Configuration](configuration.md).

## Removing

- Stop the services and keep the data: `docker compose down`.
- Stop the services and delete the data: `docker compose down -v`.

## Troubleshooting

| Symptom                        | Cause                                               | Fix                                                                                             |
| ------------------------------ | --------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `port is already allocated`    | Another process uses the host port                  | Set the matching variable from [Configuration](#configuration) and rerun `docker compose up -d` |
| `bun: command not found`       | Bun is not installed                                | Install Bun from the official site and reopen the terminal                                      |
| `app_test` database is missing | The volume existed before the init script was added | `docker compose down -v`, then `docker compose up -d` (deletes local data)                      |

## References

- [Bun installation](https://bun.com/docs/installation)
- [Docker Compose](https://docs.docker.com/compose/)
- [GitHub: creating a repository from a template](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template)
- [Mailpit](https://mailpit.axllent.org/)
