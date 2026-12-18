export interface Seeder {
	name: string
	run: () => Promise<void>
}

export const seeders: Seeder[] = []
