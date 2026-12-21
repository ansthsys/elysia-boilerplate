import { cp, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'

const root = process.cwd()
const fixtures = join(root, 'test/consumers')
const skipped = new Set(['node_modules', '.git', 'dist', 'openapi.json', '.env', '.env.test'])

async function run(cmd: string[], cwd: string, env: Record<string, string> = {}) {
	const proc = Bun.spawn(cmd, { cwd, env: { ...process.env, ...env }, stdout: 'pipe', stderr: 'pipe' })
	const [stdout, stderr, exitCode] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited,
	])
	if (exitCode !== 0) throw new Error(`${cmd.join(' ')} failed in ${cwd}\n${stdout}${stderr}`)
}

async function copyBackend(target: string) {
	await cp(root, target, {
		recursive: true,
		filter: (source) => !skipped.has(basename(source)) && !source.startsWith(fixtures),
	})
}

async function copyFixture(name: string, target: string) {
	await cp(join(fixtures, name), target, { recursive: true })
}

const setups: Record<string, (dir: string) => Promise<void>> = {
	async workspace(dir) {
		await Bun.write(join(dir, 'package.json'), JSON.stringify({ private: true, workspaces: ['be', 'fe'] }))
		await copyBackend(join(dir, 'be'))
		await copyFixture('workspace', join(dir, 'fe'))
		await run(['bun', 'install'], dir)
		await run(['bunx', 'tsc', '--noEmit', '-p', 'fe'], dir)
	},
	async 'side-by-side'(dir) {
		await copyBackend(join(dir, 'be'))
		await copyFixture('side-by-side', join(dir, 'fe'))
		await run(['bun', 'install'], join(dir, 'be'))
		await run(['bun', 'install'], join(dir, 'fe'))
		await run(['bunx', 'tsc', '--noEmit', '-p', '.'], join(dir, 'fe'))
	},
	async package(dir) {
		await copyBackend(join(dir, 'be'))
		await copyFixture('package', join(dir, 'fe'))
		await run(['bun', 'install'], join(dir, 'fe'))
		await run(['bunx', 'tsc', '--noEmit', '-p', '.'], join(dir, 'fe'))
	},
	async openapi(dir) {
		await copyBackend(join(dir, 'be'))
		await copyFixture('openapi', join(dir, 'fe'))
		await run(['bun', 'install'], join(dir, 'be'))
		await cp(join(dir, 'be/.env.example'), join(dir, 'be/.env'))
		await run(['bun', 'run', 'openapi:export'], join(dir, 'be'), { NODE_ENV: 'development', OPENAPI_ENABLED: 'true' })
		await run(['bunx', 'openapi-typescript@7', 'be/openapi.json', '-o', 'fe/src/api.d.ts'], dir)
		await run(['bun', 'install'], join(dir, 'fe'))
		await run(['bunx', 'tsc', '--noEmit', '-p', '.'], join(dir, 'fe'))
	},
}

let failed = false
for (const [name, setup] of Object.entries(setups)) {
	const dir = await mkdtemp(join(tmpdir(), `consumer-${name}-`))
	try {
		await setup(dir)
		console.log(`PASS ${name}`)
	} catch (error) {
		failed = true
		console.log(`FAIL ${name}\n${(error as Error).message}`)
	} finally {
		await rm(dir, { recursive: true, force: true })
	}
}
if (failed) process.exit(1)
