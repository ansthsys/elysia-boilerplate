export const PAGINATION = { defaultPerPage: 20, maxPerPage: 100 } as const

export interface PaginationMeta {
	page: number
	perPage: number
	total: number
	totalPages: number
}

export function pageMeta(query: { page: number; perPage: number }, total: number): PaginationMeta {
	return { page: query.page, perPage: query.perPage, total, totalPages: Math.ceil(total / query.perPage) }
}
