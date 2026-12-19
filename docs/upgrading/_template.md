# Upgrade to <version>

<One or two sentences: what this release changes for existing projects and who is affected.>

| Change   | Affects                       | Action |
| -------- | ----------------------------- | ------ |
| <change> | <files, features or env vars> | step 1 |

## Before you start

- Your project is on `<previous version>` (`boilerplate.version` in `package.json`).
- A clean git tree, and `bun run lint && bun run typecheck && bun test` pass.

## Steps

### 1. <step name>

**Change**

<exact files, env vars and commands; before/after code for anything not mechanical>

**Verify**

<one command with the expected output>

## Automated rules

<Only for major versions: `bunx -p @ast-grep/cli@<pinned> ast-grep scan -c upgrades/<version>/sgconfig.yml --update-all src test` and what the rules rewrite. Otherwise delete this section.>

## Verify

```bash
bun run lint && bun run typecheck && bun test && bun run build
```

Then set `boilerplate.version` to `<version>` in `package.json`.
