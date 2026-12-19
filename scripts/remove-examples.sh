#!/usr/bin/env bash
# Removes every example module, mirroring the "Remove all examples" path of docs/recipes/remove-an-example.md.
# Run from the repository root on a copy or a branch; then run the checks.
set -euo pipefail

if [ ! -f package.json ] || [ ! -d src/modules ]; then
	echo "Run this from the repository root." >&2
	exit 1
fi

# Portable in-place edit (GNU and BSD sed).
edit() {
	local file=$1
	shift
	sed -i.bak "$@" "$file"
	rm "$file.bak"
}

# 1. Examples block in src/app.ts and its imports.
edit src/app.ts -E \
	-e '/\/\/ Examples: removable/,/^$/{/^$/!d;}' \
	-e '/#modules\/(posts|categories|files|admin|notifications|audit|realtime)\/index/d'

# 2. Jobs lines in the server entry and the welcome hook in the auth config.
edit src/index.ts -e '/\/\/ Example: background jobs/{N;d;}' -e '/#jobs\/index/d'
edit src/infra/auth/index.ts -e '/\/\/ Example: background jobs/{N;d;}' -e '/#jobs\/welcome/d'

# 3. Example modules, jobs, clients, tables, factories, seeders and mail templates.
rm -rf \
	src/modules/{posts,categories,files,admin,notifications,audit,realtime} \
	src/jobs src/worker.ts src/infra/boss.ts src/infra/redis.ts \
	src/infra/db/schema/{categories,posts,files,notifications,audit-logs,relations}.ts \
	src/infra/db/factories/{categories,posts,files}.ts \
	src/infra/db/seeders/{categories,posts}.ts \
	src/mail/{welcome,posts-pending-review,notification}.ts

# 4. Schema barrel and seeder list.
edit src/infra/db/schema/index.ts -E -e "/\.\/(categories|posts|files|notifications|audit-logs|relations)'/d"
edit src/infra/db/seeders/index.ts -E \
	-e "/from '\.\/(categories|posts)'/d" \
	-e 's/, categoriesSeeder, postsSeeder//'

# 5. Example statements in the permission table.
edit src/shared/permissions.ts -E \
	-e '/^[[:space:]]+(post|category|file|audit): \[.*\],$/d' \
	-e "s/ac\.newRole\(\{ post: \['create'\] \}\)/ac.newRole({})/"

# 6. Example environment variables.
edit src/config/env.ts -E -e '/(JOBS_IN_PROCESS|POSTS_DIGEST_ENABLED|REDIS_URL)/d'
for file in .env.example .env.test.example .env.production.example; do
	edit "$file" -e '/^# Background jobs (example)$/,/^$/d' -e '/^# Cache (example)/,/^$/d'
done
edit docs/reference/env-vars.md -e '/^## Jobs$/,/^## Platform$/{/^## Platform$/!d;}'

# 7. pg-boss and the worker entry.
bun pm pkg delete scripts.worker
bun pm pkg set scripts.build="bun build --target=bun --minify --sourcemap=linked --outdir=dist --root=src src/index.ts src/infra/db/migrate.ts src/infra/db/seed.ts"
bun remove pg-boss

# 8. Example tests and fixtures.
rm -f \
	test/{posts,categories,files,admin,jobs,notifications,audit,realtime,cache}.test.ts \
	test/fixtures/{files-oversize,cache}.ts
edit test/helpers.ts -E -e "/factories\/(categories|files|posts)'/d"
edit test/fixtures/auth-matrix.ts -E -e '/(adminOverview|auditList)/d'
edit test/auth-matrix.test.ts -E -e '/(adminOverview|auditList):/d'

# 9. Example docs pages, every line that links to them, and example rows and mentions in core pages.
rm -rf docs/examples
rm -f docs/guides/{background-jobs,scheduling}.md docs/recipes/new-job.md
edit .agents/skills/elysia-boilerplate/references/jobs-and-mail.md -e '/^## Jobs$/,$d'
for file in README.md $(find docs .agents/skills/elysia-boilerplate -name '*.md'); do
	edit "$file" -E -e '/\]\([./]*(docs\/)?(examples\/[a-z-]+|(guides\/)?(background-jobs|scheduling)|(recipes\/)?new-job)\.md(#[a-z-]*)?\)/d'
done
edit docs/reference/feature-coverage.md -E -e '/docs\/examples\/|docs\/guides\/(background-jobs|scheduling)\.md/d'
edit docs/getting-started/project-structure.md -E -e '/\(example: |\(example\)/d'
edit docs/getting-started/installation.md -E -e '/REDIS_PORT|Redis \(cache example\)|redis_data/d'
edit docs/reference/scripts.md -E -e '/^\| `worker`/d' -e 's# src/worker\.ts##' -e 's/server, worker, migration/server, migration/'
edit docs/guides/logging.md -e '/queueMail/d'
edit README.md -e '/^### Background jobs$/,/^### Auth$/{/^### Auth$/!d;}' -e '/^Examples are working, tested modules/d'
for file in docs/deployment/*.md; do
	edit "$file" -E -e '/worker\.js|JOBS_IN_PROCESS/d'
done

# 10. Migrations: a fresh project starts from the core tables only.
rm -rf drizzle
bun run db:generate --name init

# 11. Redis service in compose and CI, and the worker service in the production compose.
edit docker-compose.yml -e '/^  redis:$/,/^$/d' -e '/^  redis_data:$/d'
edit .github/workflows/ci.yml -e '/^      redis:$/{N;N;d;}'
edit compose.prod.yml -e '/^  worker:$/,/^$/d'

bun run format
echo "Examples removed. Next: bun install && bun run lint && bun run typecheck && bun test && bun run build"
