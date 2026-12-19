# Upgrading

A project created from this template is a copy, not a fork: it does not receive boilerplate changes automatically. This page explains how versions are numbered, how to bring a newer boilerplate version into your project by hand, and where the per-release notes and framework upgrade guides live.

| Upgrade                                  | Use when                                   | Guide                                                                                 |
| ---------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------- |
| Newer boilerplate version                | a release fixes or adds something you want | [Template update](#template-update)                                                   |
| Elysia 1.4 → 2                           | you move the project to Elysia 2           | [Upgrade to Elysia 2](elysia-v2.md)                                                   |
| A dependency (Better Auth, Drizzle, ...) | its changelog lists a fix you need         | the library's own upgrade notes; then `bun run lint && bun run typecheck && bun test` |

## Versioning

- Releases follow [semantic versioning](https://semver.org/) and are tagged `v<version>` on GitHub, with notes in `CHANGELOG.md` of the boilerplate repository.
- `0.x` releases may contain breaking changes; each one has an upgrade note.
- From `1.0.0` on, breaking changes only ship in major versions.
- Your project's base version is `boilerplate.version` in `package.json`. `bun run init` keeps it; update it after every template update.

## Template update

**Change**

```bash
git remote add boilerplate https://github.com/ansthsys/elysia-boilerplate.git
git fetch boilerplate --tags
git diff v<your-version> v<target-version> --stat
git diff v<your-version> v<target-version> -- src/http src/infra docs/   # review per area
```

Then, for each version between yours and the target, follow `docs/upgrading/<version>.md` in order (in the boilerplate repository at that tag), copy the changes you want, and set `boilerplate.version` to the target.

- Single fixes: atomic commits make `git cherry-pick <commit>` from the `boilerplate` remote practical.
- Major versions ship [ast-grep](https://ast-grep.github.io/) rules for mechanical changes. Fetch them from the tag and run them:

```bash
git checkout v<target-version> -- upgrades/<target-version>
bunx -p @ast-grep/cli@0.51.4 ast-grep scan -c upgrades/<target-version>/sgconfig.yml src test
bunx -p @ast-grep/cli@0.51.4 ast-grep scan -c upgrades/<target-version>/sgconfig.yml --update-all src test
```

The first command lists the matches; the second applies the fixes.

**Verify**

```bash
bun run lint && bun run typecheck && bun test && bun run build
```

**Gotchas**

- Review `drizzle/` changes rather than copying them: generate your own migration with `bun run db:generate` after copying schema changes.
- Example modules you removed show up in the diff; skip those paths.
- Delete the fetched `upgrades/` folder after running the rules; it is not part of your project.

## Release notes

Every boilerplate release that needs action from existing projects has a page `docs/upgrading/<version>.md` with the same sections: what changed, who is affected, the steps, and how to verify. Releases without such a page need no action beyond the template update.

## References

- [Upgrade to Elysia 2](elysia-v2.md)
- [Semantic Versioning](https://semver.org/)
- [ast-grep: rule configuration](https://ast-grep.github.io/guide/rule-config.html)
