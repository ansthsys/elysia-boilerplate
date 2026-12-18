# Files

An example of safe user uploads: the real content type is detected from the file's bytes, size is limited, every file belongs to a user, downloads are private and work for local and S3 storage, and deletion removes the bytes as well as the row. It is an example: remove it with the [removal recipe](../recipes/remove-an-example.md#files).

| Demonstrates                                        | Where                                                      |
| --------------------------------------------------- | ---------------------------------------------------------- |
| `t.File({ maxSize })` + `fileType()`                | `src/modules/files/model.ts`, `src/modules/files/index.ts` |
| Detected MIME type stored with the row              | `src/modules/files/service.ts` (`file-type`)               |
| Ownership, 404 for other users' files               | `findVisible` in `src/modules/files/service.ts`            |
| Local stream vs S3 presigned redirect               | `download` in the service, `redirect` in the controller    |
| Write order: bytes then row; delete: row then bytes | `upload` / `remove` in the service                         |

## How it works

```mermaid
sequenceDiagram
  participant C as Client
  participant A as POST /api/files
  participant S as Storage
  participant D as Database
  C->>A: multipart { file }
  A->>A: t.File maxSize, fileType() magic bytes
  A->>S: writeFile(files/<owner>/<id>/<name>)
  A->>D: insert row (detected mimeType, size)
  A-->>C: 201 metadata
```

If the row cannot be written, the stored bytes are deleted again. On delete, the row goes first; if the bytes cannot be removed, a warning is logged and the response is still 204, because an orphaned object is harmless and a row pointing to missing bytes is not.

## Configuration

| Variable                | Default | Description                                             |
| ----------------------- | ------- | ------------------------------------------------------- |
| `STORAGE_MAX_FILE_SIZE` | `5m`    | upload limit (`<bytes>`, `<n>k` or `<n>m`)              |
| `STORAGE_PATH`, `S3_*`  |         | where the bytes go; see [Storage](../guides/storage.md) |

Allowed types: `image/png`, `image/jpeg`, `image/webp`, `application/pdf` (`ALLOWED_FILE_TYPES` in `model.ts`).

## Endpoints

All routes require a session (`auth: true`), under `/api/files`, tag `Files`.

| Method | Path            | Success                                                                                   | Errors        |
| ------ | --------------- | ----------------------------------------------------------------------------------------- | ------------- |
| POST   | `/`             | 201, metadata (`id`, `originalName`, `mimeType`, `size`, ...)                             | 401, 415, 422 |
| GET    | `/`             | 200, the caller's files, newest first, paginated                                          | 401           |
| GET    | `/:id`          | 200, metadata; owner or `can(file:delete)`                                                | 401, 404      |
| GET    | `/:id/download` | local: 200 with `content-disposition: attachment`; S3: 302 to a presigned URL (5 minutes) | 401, 404      |
| DELETE | `/:id`          | 204; owner or `can(file:delete)`; bytes and row removed                                   | 401, 404      |

## Upload rules

| Check                                                                 | Result                                                                                                                                 |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Bigger than the limit                                                 | 422 `VALIDATION_ERROR` on `/file` (Elysia's schema validation; it is not mapped to 413 because that would need parsing error messages) |
| Content not an allowed type (whatever the extension or declared type) | 415 `UNSUPPORTED_MEDIA_TYPE`                                                                                                           |
| Stored name                                                           | normalized to `A–Z a–z 0–9 . _ -`, at most 100 characters; the original name is kept in the row                                        |

**Change**

Upload from a browser with `FormData`; the session cookie must be sent:

```ts
const form = new FormData()
form.append('file', input.files[0])
const response = await fetch('http://localhost:3000/api/files', { method: 'POST', body: form, credentials: 'include' })
```

**Verify**

```bash
curl -s -X POST localhost:3000/api/files -b cookies.txt -F "file=@photo.png;type=image/png"
```

Expected: `201` with `"mimeType":"image/png"`.

**Gotchas**

- Do not trust `file.type` or the extension; the stored `mimeType` comes from the bytes.
- Downloads always use `attachment`, so a browser never renders an uploaded file inline on your API's origin.

## Customizing

- **Direct-to-S3 uploads** for large files: hand the browser a presigned `PUT` URL and store the key when it confirms (see [Storage → Uploads](../guides/storage.md#uploads)).
- **Other types**: edit `ALLOWED_FILE_TYPES`.
- **Image processing or virus scanning**: run it after `writeFile`, for example in a background job, before marking the file as available. Not included.

## Removing

Follow [Remove an example → Files](../recipes/remove-an-example.md#files). No other example depends on it, except the admin overview's file counts.

## Troubleshooting

| Symptom                           | Cause                                                      | Fix                                                         |
| --------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------- |
| 415 for a real image              | Its format is not in `ALLOWED_FILE_TYPES` (e.g. GIF, HEIC) | Add the type                                                |
| 422 on `/file` for a large upload | Bigger than `STORAGE_MAX_FILE_SIZE`                        | Raise the limit, or upload directly to S3                   |
| Download link expires             | Presigned URLs last 5 minutes                              | Request `/download` again; change the expiry in the service |

## References

- [Elysia: file upload](https://elysiajs.com/patterns/file-upload)
- [file-type](https://github.com/sindresorhus/file-type)
- [Storage guide](../guides/storage.md)
