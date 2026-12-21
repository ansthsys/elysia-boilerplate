try {
	const { env } = await import('#config/env')
	console.log(JSON.stringify({ ok: true, env }))
} catch (error) {
	console.log(JSON.stringify({ ok: false, message: (error as Error).message }))
}
