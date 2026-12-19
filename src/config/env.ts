type Level = 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'

const errors: string[] = []

function read(name: string): string | undefined {
	const value = process.env[name]?.trim()
	return value === '' ? undefined : value
}

function str(name: string, fallback?: string): string {
	const value = read(name) ?? fallback
	if (value === undefined) errors.push(`${name} is required`)
	return value ?? ''
}

function bool(name: string, fallback: boolean): boolean {
	const value = read(name)
	if (value === undefined) return fallback
	if (value === 'true') return true
	if (value === 'false') return false
	errors.push(`${name} must be "true" or "false"`)
	return fallback
}

function int(name: string, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
	const value = read(name)
	if (value === undefined) return fallback
	const parsed = Number(value)
	if (!Number.isInteger(parsed) || parsed < min || parsed > max)
		errors.push(`${name} must be an integer between ${min} and ${max}`)
	return parsed
}

function oneOf<T extends string>(name: string, allowed: readonly T[], fallback: T): T {
	const value = read(name) ?? fallback
	if (!allowed.includes(value as T)) errors.push(`${name} must be one of: ${allowed.join(', ')}`)
	return value as T
}

type FileSize = number | `${number}k` | `${number}m`

// Elysia's t.File({ maxSize }) takes a number of bytes or a `<n>k` / `<n>m` string, so the value keeps that type.
function fileSize(name: string, fallback: FileSize): FileSize {
	const value = read(name)
	if (value === undefined) return fallback
	if (!/^\d+[km]?$/.test(value)) {
		errors.push(`${name} must be a number of bytes with an optional k or m suffix, e.g. 5m`)
		return fallback
	}
	return /\d$/.test(value) ? Number(value) : (value as FileSize)
}

function list(name: string, fallback: string): string[] {
	return (read(name) ?? fallback)
		.split(',')
		.map((item) => item.trim())
		.filter(Boolean)
}

function url(name: string, fallback?: string): string {
	const value = str(name, fallback)
	if (!value) return value
	try {
		new URL(value)
	} catch {
		errors.push(`${name} must be a valid URL`)
	}
	return value.replace(/\/+$/, '')
}

const NODE_ENV = oneOf('NODE_ENV', ['development', 'test', 'production'] as const, 'development')

export const isProduction = NODE_ENV === 'production'
export const isTest = NODE_ENV === 'test'

const APP_NAME = str('APP_NAME', 'Elysia Boilerplate')

export const env = {
	NODE_ENV,
	HOST: str('HOST', '0.0.0.0'),
	PORT: int('PORT', 3000, 1, 65535),
	APP_NAME,
	APP_URL: url('APP_URL', 'http://localhost:3000'),
	LOG_LEVEL: oneOf<Level>(
		'LOG_LEVEL',
		['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'],
		NODE_ENV === 'test' ? 'silent' : 'info',
	),
	CORS_ORIGINS: list('CORS_ORIGINS', 'http://localhost:5173'),
	TRUST_PROXY: bool('TRUST_PROXY', false),
	RATE_LIMIT_ENABLED: bool('RATE_LIMIT_ENABLED', true),
	RATE_LIMIT_MAX: int('RATE_LIMIT_MAX', 100, 1),
	RATE_LIMIT_WINDOW_MS: int('RATE_LIMIT_WINDOW_MS', 60000, 1000),
	OPENAPI_ENABLED: bool('OPENAPI_ENABLED', !isProduction),
	DATABASE_URL: str('DATABASE_URL'),
	AUTH_ENABLED: bool('AUTH_ENABLED', true),
	BETTER_AUTH_SECRET: read('BETTER_AUTH_SECRET') ?? '',
	AUTH_REQUIRE_EMAIL_VERIFICATION: bool('AUTH_REQUIRE_EMAIL_VERIFICATION', false),
	ADMIN_ENABLED: bool('ADMIN_ENABLED', true),
	API_KEYS_ENABLED: bool('API_KEYS_ENABLED', false),
	GITHUB_CLIENT_ID: read('GITHUB_CLIENT_ID'),
	GITHUB_CLIENT_SECRET: read('GITHUB_CLIENT_SECRET'),
	MAIL_FROM: str('MAIL_FROM', `${APP_NAME} <no-reply@localhost>`),
	MAIL_REPLY_TO: read('MAIL_REPLY_TO'),
	SMTP_HOST: read('SMTP_HOST'),
	SMTP_PORT: int('SMTP_PORT', 587, 1, 65535),
	SMTP_SECURE: bool('SMTP_SECURE', false),
	SMTP_USER: read('SMTP_USER'),
	SMTP_PASSWORD: read('SMTP_PASSWORD'),
	STORAGE_PATH: str('STORAGE_PATH', './storage'),
	STORAGE_MAX_FILE_SIZE: fileSize('STORAGE_MAX_FILE_SIZE', '5m'),
	S3_BUCKET: read('S3_BUCKET'),
	S3_REGION: str('S3_REGION', 'us-east-1'),
	S3_ENDPOINT: read('S3_ENDPOINT'),
	S3_ACCESS_KEY_ID: read('S3_ACCESS_KEY_ID'),
	S3_SECRET_ACCESS_KEY: read('S3_SECRET_ACCESS_KEY'),
	JOBS_IN_PROCESS: bool('JOBS_IN_PROCESS', true),
	POSTS_DIGEST_ENABLED: bool('POSTS_DIGEST_ENABLED', false),
	REDIS_URL: read('REDIS_URL'),
	VERCEL: Boolean(read('VERCEL')),
} as const

if (isProduction && !env.APP_URL.startsWith('https://')) errors.push('APP_URL must use https:// in production')

if (env.DATABASE_URL && !/^postgres(ql)?:\/\//.test(env.DATABASE_URL))
	errors.push('DATABASE_URL must be a postgres:// URL')

if (Boolean(env.GITHUB_CLIENT_ID) !== Boolean(env.GITHUB_CLIENT_SECRET))
	errors.push('GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET must be set together')

const PLACEHOLDER_MAIL_DOMAINS = ['localhost', 'example.com', 'example.org', 'example.net', 'resend.dev']
const mailFromDomain = (env.MAIL_FROM.match(/<([^>]+)>/)?.[1] ?? env.MAIL_FROM).split('@')[1]?.toLowerCase() ?? ''
if (env.SMTP_USER && !env.SMTP_PASSWORD) errors.push('SMTP_PASSWORD is required when SMTP_USER is set')
if (
	isProduction &&
	env.SMTP_HOST &&
	(PLACEHOLDER_MAIL_DOMAINS.includes(mailFromDomain) ||
		mailFromDomain.endsWith('.test') ||
		mailFromDomain.endsWith('.local'))
)
	errors.push('MAIL_FROM must use a domain you own in production')
if (env.MAIL_REPLY_TO && !env.MAIL_REPLY_TO.includes('@')) errors.push('MAIL_REPLY_TO must be an email address')

if (isProduction && env.AUTH_ENABLED && env.AUTH_REQUIRE_EMAIL_VERIFICATION && !env.SMTP_HOST)
	errors.push('SMTP_HOST is required in production when AUTH_REQUIRE_EMAIL_VERIFICATION=true')

if (env.S3_ENDPOINT && !URL.canParse(env.S3_ENDPOINT)) errors.push('S3_ENDPOINT must be a valid URL')
if (env.S3_BUCKET && !env.S3_ACCESS_KEY_ID) errors.push('S3_ACCESS_KEY_ID is required when S3_BUCKET is set')
if (env.S3_BUCKET && !env.S3_SECRET_ACCESS_KEY) errors.push('S3_SECRET_ACCESS_KEY is required when S3_BUCKET is set')

if (env.REDIS_URL && !/^rediss?:\/\//.test(env.REDIS_URL)) errors.push('REDIS_URL must be a redis:// or rediss:// URL')

const EXAMPLE_AUTH_SECRET = 'replace-me-with-openssl-rand-base64-32-output'
if (env.AUTH_ENABLED && env.BETTER_AUTH_SECRET.length < 32)
	errors.push('BETTER_AUTH_SECRET must be at least 32 characters (generate one with: openssl rand -base64 32)')
if (isProduction && env.BETTER_AUTH_SECRET === EXAMPLE_AUTH_SECRET)
	errors.push('BETTER_AUTH_SECRET must not use the example value in production')

for (const origin of env.CORS_ORIGINS) {
	if (origin === '*') errors.push('CORS_ORIGINS must list explicit origins; "*" is not allowed with credentials')
	else if (!URL.canParse(origin) || new URL(origin).origin !== origin)
		errors.push(`CORS_ORIGINS entry "${origin}" must be an origin such as https://app.example.com`)
}

if (errors.length > 0) {
	throw new Error(`Invalid environment:\n${errors.map((error) => `  - ${error}`).join('\n')}`)
}
