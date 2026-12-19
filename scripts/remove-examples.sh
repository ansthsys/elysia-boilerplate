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
for file in .env.example .env.test.example; do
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

# 9. Example docs pages and their index links.
rm -f \
	docs/examples/{posts-categories,files,admin,background-jobs,notifications,audit-log,realtime,cache}.md \
	docs/guides/{background-jobs,scheduling}.md docs/recipes/new-job.md
edit docs/README.md -E -e '/\]\((examples\/[a-z-]+|guides\/(background-jobs|scheduling)|recipes\/new-job)\.md\)/d'

# 10. Migrations: a fresh project starts from the core tables only.
rm -rf drizzle
bun run db:generate --name init

# 11. Redis service in compose and CI.
edit docker-compose.yml -e '/^  redis:$/,/^$/d' -e '/^  redis_data:$/d'
edit .github/workflows/ci.yml -e '/^      redis:$/{N;N;d;}'

bun run format
echo "Examples removed. Next: bun install && bun run lint && bun run typecheck && bun test && bun run build"
