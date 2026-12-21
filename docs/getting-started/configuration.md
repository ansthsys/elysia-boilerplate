# Configuration

Application settings come from environment variables. Bun loads the `.env*` files itself, so no dotenv package is needed. One module reads the variables and validates them; the rest of the code imports the result.

| File                                   | Loaded when                   | Created from        | Committed |
| -------------------------------------- | ----------------------------- | ------------------- | --------- |
| `.env`                                 | always                        | `.env.example`      | no        |
| `.env.development` / `.env.production` | `NODE_ENV` matches            | you                 | no        |
| `.env.test`                            | `bun test` (`NODE_ENV=test`)  | `.env.test.example` | no        |
| `.env.local`                           | always except `NODE_ENV=test` | you                 | no        |

## How it works

Bun reads the files in the table in order of increasing precedence: `.env`, then the file for the current `NODE_ENV`, then `.env.local`. A variable already set in the shell wins over every file.

`src/config/env.ts` is the only module that reads `process.env`. It collects every invalid value and throws once, so a bad setup reports all problems together:

```text
Invalid environment:
  - PORT must be an integer between 1 and 65535
  - DATABASE_URL is required
```

## Configuration

| Variable   | Default       | Required | Description                           |
| ---------- | ------------- | -------- | ------------------------------------- |
| `NODE_ENV` | `development` | no       | `development`, `test` or `production` |

Every variable is added together with the feature that uses it, to `.env.example`, `.env.test.example` and the [environment variables reference](../reference/env-vars.md).

## Set up the files

**Change**

```bash
cp .env.example .env
cp .env.test.example .env.test
```

`bun run init` does this for you when the files do not exist.

**Verify**

```bash
ls -a | grep '^\.env'
```

Expected: `.env`, `.env.example`, `.env.test` and `.env.test.example`.

**Gotchas**

- `.env` and every `.env.*` file except the examples are git-ignored. Never commit secrets.
- CI copies `.env.test.example` to `.env.test`, so test settings belong in the example file.
- Do not read `process.env` anywhere else; add the variable to the environment module instead.

## Customizing

- Add a variable: declare it in `src/config/env.ts`, `.env.example`, `.env.test.example` and the reference page with the same default.
- Environment-specific files such as `.env.production` stay on the machine that needs them.

## Troubleshooting

| Symptom                         | Cause                                       | Fix                                       |
| ------------------------------- | ------------------------------------------- | ----------------------------------------- |
| A value in `.env` is ignored    | The same variable is set in the shell       | Unset it in the shell, or change it there |
| `bun test` ignores `.env.local` | Bun skips `.env.local` when `NODE_ENV=test` | Put test values in `.env.test`            |
| `Invalid environment:` on start | One or more values failed validation        | Fix every line listed in the error        |

## References

- [Bun: environment variables](https://bun.com/docs/runtime/env)
