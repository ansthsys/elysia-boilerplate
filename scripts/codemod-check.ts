const ALLOWED = [{ id: 'elysia-warn-websocket', pathPrefix: 'src/modules/realtime/' }]

const proc = Bun.spawn(['bunx', '@elysia/codemod@2.0.0-rc.0', '--check', 'src'], { stdout: 'pipe', stderr: 'pipe' })
const output = (await new Response(proc.stdout).text()) + (await new Response(proc.stderr).text())
await proc.exited

const findings: { id: string; file: string }[] = []
for (const line of output.split('\n')) {
	const warning = line.match(/^warning\[([^\]]+)\]/)
	if (warning?.[1]) findings.push({ id: warning[1], file: '' })
	// A finding's location follows its header as "┌─ <file>:<line>:<column>".
	const location = line.match(/^\s*┌─ (\S+?):\d+:\d+/)
	const last = findings.at(-1)
	if (location?.[1] && last && !last.file) last.file = location[1]
}

const blocking = findings.filter(
	(finding) => !ALLOWED.some((rule) => finding.id === rule.id && finding.file.startsWith(rule.pathPrefix)),
)

if (blocking.length > 0) {
	console.error(output)
	console.error(`\n${blocking.length} codemod warning(s) need manual migration:`)
	for (const finding of blocking) console.error(`  ${finding.id} in ${finding.file || 'unknown file'}`)
	process.exit(1)
}
console.log(`codemod check passed (${findings.length} allow-listed warning(s))`)
