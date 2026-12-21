import { RedisClient } from 'bun'
import { env } from '#config/env'

// With Bun's defaults (10 s timeout, 20 retries) an unreachable Redis delays every cached request by ~10 s;
// these limits make the database fallback take milliseconds while a live Redis behaves the same.
export const redis = env.REDIS_URL ? new RedisClient(env.REDIS_URL, { connectionTimeout: 1000, maxRetries: 1 }) : null
