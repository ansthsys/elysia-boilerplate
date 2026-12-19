# Contributing

Thanks for helping improve elysia-boilerplate. This file describes how the boilerplate itself is developed. Projects created from the template can delete it (`bun run init` does this).

## Workflow

1. **Start from an issue.** Every change needs an open issue. Use a template: bug, feature, enhancement, docs or chore.
2. **Branch from `develop`.** Name it `<type>/<issue-number>-<short-slug>`, e.g. `feat/12-error-model`. `gh issue develop <n> --base develop --name <branch>` links the branch to the issue.
3. **Commit atomically.** One logical change per commit, written as [Conventional Commits](https://www.conventionalcommits.org/) (`feat(auth): add admin switch`). Every commit must pass `bun run typecheck` and `bun run lint`.
4. **Open a PR into `develop`.** The title follows Conventional Commits, the body uses the template and includes `Refs #<issue>`. Add a line to `CHANGELOG.md` under `[Unreleased]` unless the PR is labelled `no-changelog`.
5. **CI must pass.** PRs are merged with _rebase and merge_, so every commit is kept.
6. **Releases.** A maintainer opens `develop → main` titled `release: vX.Y.Z` with `Closes #…` for every included issue, then tags `vX.Y.Z` on `main`.

`main` and `develop` are protected: no direct pushes, no force pushes.

## Local checks

```bash
bun install
docker compose up -d
bun run lint && bun run typecheck && bun test && bun run build
```

`bun install` also installs a pre-commit hook that formats and lints the staged files ([Git hooks](docs/reference/scripts.md#git-hooks)).

## Code and docs rules

- Follow the conventions in `docs/` (start at `docs/README.md`) and keep the boilerplate a boilerplate: official libraries used directly, variations documented as recipes.
- **Official commands first:** scaffold, install and generate with each tool's documented command (`bun add --exact`, `bun pm pkg`, `bun run db:generate`, `bun run auth:generate`, `biome init`, …). Commit the raw output, then adjust. Never hand-write generated files or dependency entries.
- Comments explain _why_, never _what_.
- Every feature change updates its docs page, `docs/reference/feature-coverage.md` and the changelog.

## Reporting security issues

See [SECURITY.md](SECURITY.md). Do not open public issues for vulnerabilities.
