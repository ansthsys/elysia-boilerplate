import type { PaginationMeta } from '#shared'

/** Wraps a payload in the success envelope `{ data }`. */
export function ok<T>(data: T) {
	return { data }
}

/** Wraps a page of items in the paginated envelope `{ data, meta }`; `meta` may carry extra fields. */
export function paginated<T, M extends PaginationMeta = PaginationMeta>(items: T[], meta: M) {
	return { data: items, meta }
}
