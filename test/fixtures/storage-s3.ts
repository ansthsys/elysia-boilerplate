import { deleteFile, fileAt, presignedUrl, writeFile } from '#infra/storage'

const key = `tests/${Bun.randomUUIDv7()}/a.txt`
await writeFile(key, 'hello s3')
const read = await fileAt(key).text()
const url = presignedUrl(key, 60)
const download = url ? await fetch(url) : null
const downloaded = download ? { status: download.status, text: await download.text() } : null
await deleteFile(key)
const existsAfterDelete = await fileAt(key).exists()

console.log(JSON.stringify({ read, downloaded, existsAfterDelete }))
