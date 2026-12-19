import { boss } from '#infra/boss'
import { logger } from '#infra/logger'
import { type MailMessage, sendMail } from '#infra/mail'

export const SEND_MAIL = 'send-mail'

export interface SendMailJob {
	to: string[]
	message: MailMessage
	requestId?: string
}

/** Queues an email; it is sent by a worker with retries. Use sendMail() to send inline instead. */
export async function queueMail(to: string | string[], message: MailMessage, requestId?: string) {
	return boss.send(SEND_MAIL, { to: Array.isArray(to) ? to : [to], message, requestId } satisfies SendMailJob, {
		retryLimit: 5,
		retryDelay: 30,
		retryBackoff: true,
	})
}

export async function workSendMail(pollingIntervalSeconds?: number) {
	await boss.createQueue(SEND_MAIL)
	// One job per fetch keeps retries per email; parallel workers and an immediate refetch drain bursts without resending.
	await boss.work<SendMailJob>(
		SEND_MAIL,
		{ pollingIntervalSeconds, localConcurrency: 4, burstWhenBatchFull: true },
		async ([job]) => {
			if (!job) return
			await sendMail(job.data.to, job.data.message)
			logger.info({ jobId: job.id, queue: SEND_MAIL, requestId: job.data.requestId }, 'job completed')
		},
	)
}
