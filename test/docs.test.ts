import { describe, expect, it } from 'bun:test'
import { env } from '#config/env'
import pkg from '../package.json'

const read = (path: string) => Bun.file(path).text()

describe('docs', () => {
	it('documents every environment variable', async () => {
		const [example, reference] = await Promise.all([read('.env.example'), read('docs/reference/env-vars.md')])
		const missing = Object.keys(env).filter(
			(key) => !new RegExp(`^(# )?${key}=`, 'm').test(example) || !reference.includes(`\`${key}\``),
		)
		expect(missing).toEqual([])
	})

	it('lists every package script', async () => {
		const reference = await read('docs/reference/scripts.md')
		const missing = Object.keys(pkg.scripts).filter((name) => name !== 'init' && !reference.includes(`| \`${name}\``))
		expect(missing).toEqual([])
	})

	it('has no blank coverage cells', async () => {
		const rows = (await read('docs/reference/feature-coverage.md')).split('\n').filter((line) => line.startsWith('|'))
		const blank = rows.filter((row) =>
			row
				.slice(1, -1)
				.split('|')
				.some((cell) => cell.trim() === ''),
		)
		expect(rows.length).toBeGreaterThan(2)
		expect(blank).toEqual([])
	})
})
