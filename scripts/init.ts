import { rm } from 'node:fs/promises'

const MAINTAINER_FILES = [
	'CONTRIBUTING.md',
	'CHANGELOG.md',
	'SECURITY.md',
	'CODE_OF_CONDUCT.md',
	'SUPPORT.md',
	'.github/ISSUE_TEMPLATE',
	'.github/pull_request_template.md',
	'.github/workflows/maintainer.yml',
	'upgrades',
	'scripts/codemod-check.ts',
	'scripts/check-consumers.ts',
	'scripts/remove-examples.sh',
	'scripts/upgrade-rehearsal.sh',
	'docs/upgrading/_template.md',
	'test/consumers',
]

const name = prompt('Project name (package.json "name"):')?.trim()
if (!name || !/^[a-z0-9][a-z0-9._-]*$/.test(name)) {
	console.error('A lowercase npm-style name is required.')
	process.exit(1)
}

for (const path of MAINTAINER_FILES) await rm(path, { recursive: true, force: true })

const pkg = await Bun.file('package.json').json()
pkg.name = name
pkg.version = '0.1.0'
delete pkg.repository
delete pkg.scripts.init
await Bun.write('package.json', `${JSON.stringify(pkg, null, '\t')}\n`)

// The section links to CONTRIBUTING.md, which this script just deleted.
const readme = await Bun.file('README.md').text()
await Bun.write(
	'README.md',
	readme.replace('- [Contributing](#contributing)\n', '').replace(/## Contributing\n[\s\S]*?(?=## License)/, ''),
)

for (const [example, target] of [
	['.env.example', '.env'],
	['.env.test.example', '.env.test'],
] as const) {
	if (!(await Bun.file(target).exists())) await Bun.write(target, Bun.file(example))
}

await rm('scripts/init.ts', { force: true })
console.log(
	`Initialized ${name}. Boilerplate version ${pkg.boilerplate?.version ?? 'unknown'} is recorded in package.json.`,
)
