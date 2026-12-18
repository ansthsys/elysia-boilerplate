import { describe, expect, it } from 'bun:test'

describe('src/index.ts', () => {
	it('does not listen on import', async () => {
		const proc = Bun.spawn(
			[
				'bun',
				'-e',
				"const m = await import('./src/index.ts'); console.log(JSON.stringify({ server: m.default.server === null }))",
			],
			{ stdout: 'pipe', stderr: 'pipe' },
		)
		const timeout = setTimeout(() => proc.kill(), 5000)
		const [stdout, exitCode] = await Promise.all([new Response(proc.stdout).text(), proc.exited])
		clearTimeout(timeout)
		expect(exitCode).toBe(0)
		expect(JSON.parse(stdout.trim().split('\n').at(-1) ?? 'null')).toEqual({ server: true })
	})
})
