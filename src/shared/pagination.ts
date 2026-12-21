export const PAGINATION = { defaultPerPage: 20, maxPerPage: 100 } as const

export interface PageInput {
	page?: number
	perPage?: number
}

export interface PaginationMeta {
	page: number
	perPage: number
	total: number
	totalPages: number
}

/** Resolves a page request to concrete values; the defaults match `PageQuery`. */
export function pageWindow(query: PageInput) {
	const page = query.page ?? 1
	const perPage = query.perPage ?? PAGINATION.defaultPerPage
	return { page, perPage, limit: perPage, offset: (page - 1) * perPage }
}

export function pageMeta(query: PageInput, total: number): PaginationMeta {
	const { page, perPage } = pageWindow(query)
	return { page, perPage, total, totalPages: Math.ceil(total / perPage) }
}
