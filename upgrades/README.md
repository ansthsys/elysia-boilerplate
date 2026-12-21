# Upgrade rules

Maintainer folder: [ast-grep](https://ast-grep.github.io/) rules that rewrite user code for a breaking boilerplate release. Projects fetch a version's folder from its tag and run it, as described in `docs/upgrading/README.md`. `bun run init` deletes this folder from new projects.

## Layout

```text
upgrades/
└── <version>/            one folder per major release, e.g. 2.0.0
    ├── sgconfig.yml      ruleDirs: [rules]
    ├── rules/*.yml       one rule per mechanical change
    └── fixtures/*.ts     before files used to check the rules
```

## Rule

Every mechanical breaking change in a major release (a rename, a moved import, a changed call shape) ships a rule. Changes that need judgment get a step in `docs/upgrading/<version>.md` instead.

```yaml
id: rename-not-found-error
language: TypeScript
rule:
  pattern: new NotFoundError($$$ARGS)
fix: new NotFound($$$ARGS)
message: NotFoundError is now NotFound
severity: warning
```

## Checking a rule

```bash
bunx -p @ast-grep/cli@0.51.4 ast-grep scan -c upgrades/<version>/sgconfig.yml upgrades/<version>/fixtures
```

Every fixture must report the expected matches, and `--update-all` on a copy must produce code that passes `bun run typecheck`. Snapshot tests are optional: see [ast-grep: test your rule](https://ast-grep.github.io/guide/test-rule.html).
