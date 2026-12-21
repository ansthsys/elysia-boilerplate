import { categoriesSeeder } from './categories'
import { postsSeeder } from './posts'
import { usersSeeder } from './users'

export interface Seeder {
	name: string
	run: () => Promise<void>
}

export const seeders: Seeder[] = [usersSeeder, categoriesSeeder, postsSeeder]
