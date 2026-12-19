#!/usr/bin/env bash
# Rehearses docs/upgrading/elysia-v2.md on a temporary copy and prints what is left for manual work.
# Run from the repository root with the test services up; the copy is deleted afterwards.
set -uo pipefail

# The release candidates the guide was last checked against.
CODEMOD=@elysia/codemod@2.0.0-rc.0
DEPS=(elysia@2.0.0-rc.10 @elysia/cors@2.0.0-rc.1 @elysia/openapi@2.0.0-rc.2 elysia-rate-limit@5.1.2 typebox@1.4.10)
DEV_DEPS=(@elysia/eden@2.0.0-rc.2)

if [ ! -f package.json ] || [ ! -d src ]; then
	echo "Run this from the repository root." >&2
	exit 1
fi

export HUSKY=0
root=$(pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

git ls-files -co --exclude-standard | tar -cf - -T - | tar -xf - -C "$work"
cp "$root/.env.test" "$work/.env.test" 2>/dev/null || cp "$work/.env.test.example" "$work/.env.test"
cd "$work"
git init -q && git add -A && git -c user.name=rehearsal -c user.email=rehearsal@localhost commit -qm base
bun install --frozen-lockfile >/dev/null 2>&1

echo "== 1. Codemod findings ($CODEMOD --check)"
bunx "$CODEMOD" --check 2>&1 | grep -E '^(help|warning)\[' | sort | uniq -c | sort -rn
bunx "$CODEMOD" --yes >/dev/null 2>&1
echo "Applied: $(git diff --shortstat)"

echo "== 2. Dependencies"
bun pm pkg delete overrides
bun remove @sinclair/typebox >/dev/null 2>&1
bun add --exact "${DEPS[@]}" >/dev/null 2>&1
bun add -d --exact "${DEV_DEPS[@]}" >/dev/null 2>&1
echo "Installed: ${DEPS[*]} ${DEV_DEPS[*]}"
bun run format >/dev/null 2>&1

echo "== 3. Typecheck"
bun run typecheck >typecheck.log 2>&1
typecheck_errors=$(grep -c 'error TS' typecheck.log)
echo "$typecheck_errors error(s); by code:"
grep -oE 'error TS[0-9]+' typecheck.log | sort | uniq -c | sort -rn
echo "By file:"
grep -E 'error TS' typecheck.log | cut -d'(' -f1 | sort | uniq -c | sort -rn

echo "== 4. Tests"
bun test >test.log 2>&1
grep -E '^ *[0-9]+ (pass|fail|skip)$' test.log
echo "Load errors:"
grep -E '^[A-Za-z]*Error: ' test.log | sort | uniq -c | sort -rn | head -20

echo "== Summary"
if [ "$typecheck_errors" -eq 0 ] && ! grep -qE '^ *[1-9][0-9]* fail$' test.log; then
	echo "The upgrade passes typecheck and tests."
else
	echo "Manual work remains: compare the findings above with step 6 of docs/upgrading/elysia-v2.md."
	exit 1
fi
