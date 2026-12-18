import type { PaginationMeta } from '#shared'

/** Wraps a payload in the success envelope `{ data }`. */
export function ok<T>(data: T) {
	return { data }
}

/** Wraps a page of items in the paginated envelope `{ data, meta }`. */
export function paginated<T>(items: T[], meta: PaginationMeta) {
	return { data: items, meta }
}
