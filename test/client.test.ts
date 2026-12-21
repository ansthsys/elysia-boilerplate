import { describe, expect, it } from 'bun:test'
import { api } from './helpers'

describe('typed client', () => {
	it('calls routes through the typed client', async () => {
		const { data, status } = await api.health.get()
		expect(status).toBe(200)
		expect(data?.data.status).toBe('ok')
	})
})
