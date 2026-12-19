import { existsSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'

const files = [
	'README.md',
	'AGENTS.md',
	...new Bun.Glob('docs/**/*.md').scanSync(),
	...new Bun.Glob('.agents/skills/elysia-boilerplate/**/*.md').scanSync({ dot: true }),
].filter((file) => existsSync(file))

// GitHub's heading anchors: lowercase, punctuation dropped, spaces to hyphens, "-1", "-2" for repeats.
function anchors(markdown: string) {
	const seen = new Map<string, number>()
	const result = new Set<string>()
	for (const [, heading = ''] of withoutFences(markdown).matchAll(/^#{1,6}\s+(.+?)\s*#*$/gm)) {
		const slug = heading
			.toLowerCase()
			.replace(/[^\p{L}\p{N}\s_-]/gu, '')
			.replace(/\s/g, '-')
		const count = seen.get(slug) ?? 0
		seen.set(slug, count + 1)
		result.add(count === 0 ? slug : `${slug}-${count}`)
	}
	return result
}

function withoutFences(markdown: string) {
	return markdown.replace(/^(```|~~~)[\s\S]*?^\1/gm, '')
}

function withoutCode(markdown: string) {
	return withoutFences(markdown).replace(/`[^`\n]*`/g, '')
}

const cache = new Map<string, Set<string>>()
async function anchorsOf(file: string) {
	if (!cache.has(file)) cache.set(file, anchors(await Bun.file(file).text()))
	return cache.get(file) ?? new Set<string>()
}

const broken: string[] = []
for (const file of files) {
	const markdown = await Bun.file(file).text()
	for (const [, target = ''] of withoutCode(markdown).matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
		if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue
		const [path = '', anchor] = target.split('#')
		const resolved = path ? normalize(join(dirname(file), decodeURIComponent(path))) : file
		if (!existsSync(resolved)) broken.push(`${file}: ${target} (file not found)`)
		else if (anchor && resolved.endsWith('.md') && !(await anchorsOf(resolved)).has(anchor.toLowerCase()))
			broken.push(`${file}: ${target} (heading not found)`)
	}
}

if (broken.length > 0) {
	console.error(`${broken.length} broken link(s):\n${broken.map((line) => `  ${line}`).join('\n')}`)
	process.exit(1)
}
console.log(`docs links ok (${files.length} files)`)
