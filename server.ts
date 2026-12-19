// @ts-expect-error dist/ is untyped build output that exists only after `bun run build` (the vercel-build script).
import app from './dist/index.js'

export default app
