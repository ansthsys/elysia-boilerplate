import { t } from 'elysia'
import { env } from '#config/env'
import { Ok, Paginated } from '#http/schemas/envelope'
import { PageQuery } from '#http/schemas/pagination'
import { files } from '#infra/db/schema/files'
import { createSelectSchema, type Static } from '#infra/db/typebox'

export const ALLOWED_FILE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'] as const

export const FileRow = createSelectSchema(files)
export const FileMetadata = t.Omit(FileRow, ['key'])

export const FileUpload = t.Object({ file: t.File({ maxSize: env.STORAGE_MAX_FILE_SIZE }) })

export const FileListQuery = PageQuery

export const FileResponse = Ok(FileMetadata)
export const FileListResponse = Paginated(FileMetadata)
export const NoContent = t.Undefined()

export type StoredFile = Static<typeof FileRow>
export type FileListQuery = Static<typeof FileListQuery>
