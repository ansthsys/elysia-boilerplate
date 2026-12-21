export async function runFixture(fixture: string, env: Record<string, string | undefined>) {
	const proc = Bun.spawn(['bun', `test/fixtures/${fixture}.ts`], {
		env: { ...process.env, ...env },
		stdout: 'pipe',
		stderr: 'pipe',
	})
	const [stdout, stderr, exitCode] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited,
	])
	return { stdout, stderr, exitCode, json: () => JSON.parse(stdout.trim().split('\n').at(-1) ?? 'null') }
}
