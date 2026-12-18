# Storage

Uploaded files are stored on the local disk or in any S3-compatible object storage, using Bun's built-in `Bun.file` and `S3Client`. `S3_BUCKET` selects S3; otherwise files go to `STORAGE_PATH`. There is no driver layer: `fileAt(key)` returns a Bun file or an S3 object with the same methods. This is core.

| Option                 | Use when                                                 | You change     | Details                                         |
| ---------------------- | -------------------------------------------------------- | -------------- | ----------------------------------------------- |
| Local folder (default) | development and a single server with a persistent volume | `STORAGE_PATH` | [Local folder](#local-folder)                   |
| S3-compatible          | serverless, several servers, CDN, large files            | `S3_*`         | [S3-compatible storage](#s3-compatible-storage) |

## How it works

| Helper (`#infra/storage`)            | Does                                                                                                                  |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `fileAt(key)`                        | `Bun.file(STORAGE_PATH/key)` or `s3.file(key)`: `text()`, `arrayBuffer()`, `stream()`, `exists()`, `size`, `delete()` |
| `writeFile(key, data)`               | writes a string, `Blob`, `ArrayBuffer` or `Uint8Array`; local writes create parent folders                            |
| `deleteFile(key)`                    | deletes the file if it exists                                                                                         |
| `presignedUrl(key, expiresIn = 300)` | a temporary download URL for S3; `null` for local storage                                                             |
| `assertKey(key)`                     | rejects keys that could escape the storage root                                                                       |
| `s3`                                 | the configured `S3Client`, or `null`                                                                                  |

Keys look like `<area>/<id>/<name>`, for example `avatars/0193f0c2.../avatar.png`. Allowed characters: letters, digits, `/`, `_`, `.`, `-`; no leading `/`, no `..`, at most 512 characters. Store the **key** in the database, never a URL: URLs change with the storage choice and presigned URLs expire.

## Configuration

| Variable                | Default     | Required                | Description                                            |
| ----------------------- | ----------- | ----------------------- | ------------------------------------------------------ |
| `STORAGE_PATH`          | `./storage` | no                      | local folder (git-ignored); `./storage/test` in tests  |
| `STORAGE_MAX_FILE_SIZE` | `5m`        | no                      | upload limit: bytes with an optional `k` or `m` suffix |
| `S3_BUCKET`             | —           | no                      | bucket; empty means local storage                      |
| `S3_REGION`             | `us-east-1` | no                      | region                                                 |
| `S3_ENDPOINT`           | —           | no                      | endpoint URL for non-AWS services                      |
| `S3_ACCESS_KEY_ID`      | —           | when `S3_BUCKET` is set | access key                                             |
| `S3_SECRET_ACCESS_KEY`  | —           | when `S3_BUCKET` is set | secret key                                             |

## Local folder

**Change**

Nothing for development. In Docker, mount a named volume on the storage folder so files survive restarts and image updates:

```yaml
volumes:
  - storage_data:/app/storage
```

**Verify**

```bash
bun test test/storage.test.ts
```

**Gotchas**

- Local storage does not work on serverless platforms (no persistent disk) or with several replicas (each has its own disk). Use S3 there.
- The image runs as the `bun` user; the folder must be writable by it (the Dockerfile prepares `/app/storage`).

## S3-compatible storage

**Change**

```bash
S3_BUCKET=my-app-uploads
S3_REGION=auto
S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
```

| Provider            | `S3_ENDPOINT`                                             | `S3_REGION`                                         | Notes                                                                                  |
| ------------------- | --------------------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------- |
| AWS S3              | — (leave empty)                                           | the bucket's region, e.g. `eu-central-1`            | IAM user or role with access to the bucket                                             |
| Cloudflare R2       | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`           | `auto`                                              | presigned URLs work on this domain, not on custom domains                              |
| DigitalOcean Spaces | `https://<region>.digitaloceanspaces.com` (e.g. `nyc3`)   | `us-east-1`                                         | the datacenter comes from the endpoint                                                 |
| Backblaze B2        | `https://s3.<region>.backblazeb2.com`                     | the region part of the endpoint, e.g. `us-east-005` | application key; HTTPS and Signature V4 only                                           |
| Supabase Storage    | `https://<project_ref>.storage.supabase.co/storage/v1/s3` | the region shown on the S3 configuration page       | S3 access keys from project settings bypass RLS; server only                           |
| Local (compose)     | `http://localhost:9000`                                   | `us-east-1`                                         | `docker compose --profile s3 up -d minio` (a RustFS image), user/password `minioadmin` |

**Verify**

```bash
docker compose --profile s3 up -d minio
docker run --rm -e AWS_ACCESS_KEY_ID=minioadmin -e AWS_SECRET_ACCESS_KEY=minioadmin -e AWS_DEFAULT_REGION=us-east-1 \
  amazon/aws-cli --endpoint-url http://host.docker.internal:9000 s3 mb s3://test-bucket
S3_TEST_ENDPOINT=http://localhost:9000 bun test test/storage.test.ts
```

Expected: the local and S3 tests pass (6 tests, none skipped).

**Gotchas**

- Bun uses path-style URLs by default, which every provider above accepts. Set `virtualHostedStyle: true` on the `S3Client` only if your provider requires it.
- Create the bucket in the provider's console before starting the app; the app does not create buckets.

## Serving files

| Storage       | How to serve                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------- |
| Local         | stream through an authenticated route: `return fileAt(key)` (a Bun file is a valid response body) |
| S3, private   | check access in the route, then redirect to `presignedUrl(key)`                                   |
| Public assets | a public bucket or a CDN in front of it; store the key and build the URL in the client            |

The [files example](../examples/files.md) implements upload and download with ownership checks.

## Uploads

Validate in the route schema, then check the real content with magic bytes, because the client controls the declared type:

```ts
.post('/', async ({ body, user }) => {
	await fileType(body.file, ['image/png', 'image/jpeg'])
	await writeFile(`avatars/${user.id}/${crypto.randomUUID()}`, body.file)
}, { auth: true, body: t.Object({ file: t.File({ maxSize: '5m' }) }) })
```

`t.File` and `fileType` come from `elysia`. `fileType` reads the file's magic bytes with the `file-type` package (a pinned dependency) and throws on a mismatch; the error handler answers `415 UNSUPPORTED_MEDIA_TYPE`. `t.File({ type: [...] })` runs the same check during validation. Use the value of `STORAGE_MAX_FILE_SIZE` for `maxSize`. For large files, let the browser upload directly to S3 with a presigned `PUT` URL, so the bytes never pass through the API:

```ts
const url = s3?.file(`uploads/${user.id}/${name}`).presign({ method: 'PUT', expiresIn: 300 })
// The client then sends: fetch(url, { method: 'PUT', body: file })
```

## Moving from local to S3

Keys are the same in both modes, so copy the folder and switch the variables:

```bash
aws s3 sync ./storage s3://my-app-uploads --endpoint-url <S3_ENDPOINT>
```

Then set `S3_*` and restart. Rows in the database keep working because they store keys.

## Production

- Local storage needs a named volume on `/app/storage` (see [Database backups](../deployment/database-backups.md) for the volume rules; the same apply).
- Local storage is unsupported on serverless and multi-replica deployments: use S3.
- Back up S3 buckets with the provider's versioning or replication.

## Troubleshooting

| Symptom                                   | Cause                                                                                              | Fix                                                                 |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `SignatureDoesNotMatch`                   | Wrong region or endpoint, wrong secret, or a skewed clock                                          | Use the region from the provider table; sync the server clock (NTP) |
| `NoSuchBucket`                            | The bucket does not exist, or the endpoint points elsewhere                                        | Create the bucket; check `S3_ENDPOINT`                              |
| Requests go to `<bucket>.<host>` and fail | The provider expects path-style, or the reverse                                                    | Toggle `virtualHostedStyle` on the `S3Client`                       |
| `EACCES` writing to `/app/storage`        | The volume is owned by root, the app runs as `bun`                                                 | `chown` the volume to the `bun` user, or recreate it from the image |
| 415 for a file that looks valid           | Its content (magic bytes) is not one of the allowed types, whatever its extension or declared type | Check the real file type; extend the allowed list if needed         |
| `Invalid storage key`                     | The key has `..`, a leading `/` or other characters                                                | Build keys from ids and sanitized names                             |

## References

- [Bun: file I/O](https://bun.com/docs/runtime/file-io)
- [Bun: S3](https://bun.com/docs/runtime/s3)
- [Elysia: file upload](https://elysiajs.com/patterns/file-upload)
- [Cloudflare R2: S3 API](https://developers.cloudflare.com/r2/api/s3/api/) and [presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
- [DigitalOcean Spaces: AWS SDKs](https://docs.digitalocean.com/products/spaces/how-to/use-aws-sdks/)
- [Backblaze B2: S3-compatible API](https://www.backblaze.com/docs/cloud-storage-s3-compatible-api)
- [Supabase Storage: S3 authentication](https://supabase.com/docs/guides/storage/s3/authentication)
- [AWS S3 endpoints](https://docs.aws.amazon.com/general/latest/gr/s3.html)
