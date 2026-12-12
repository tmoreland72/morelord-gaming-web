import type { User } from 'better-auth';
import {
	firstNameOrAdventurer,
	sendAccountWelcomeEmail,
	allNewsletterSubscribeTopics
} from '$lib/server/account-email';
import {
	optInsFromSubscribeTopics,
	upsertNewsletterSubscriber
} from '$lib/server/newsletter-subscribers';
import { getResendConfig, subscribeToNewsletter } from '$lib/server/newsletter';

export type SignupUserRow = {
	id: string;
	email: string;
	name: string;
	newsletterOptIn: boolean;
	welcomeEmailSentAt: number | null;
};

export async function getSignupUserRow(
	d1: D1Database,
	userId: string
): Promise<SignupUserRow | null> {
	const row = await d1
		.prepare(
			`SELECT id, email, name, newsletter_opt_in AS newsletterOptIn, welcome_email_sent_at AS welcomeEmailSentAt
			FROM user WHERE id = ? LIMIT 1`
		)
		.bind(userId)
		.first<Record<string, unknown>>();
	if (!row) return null;
	return {
		id: String(row.id),
		email: String(row.email),
		name: String(row.name),
		newsletterOptIn: Boolean(Number(row.newsletterOptIn)),
		welcomeEmailSentAt: row.welcomeEmailSentAt == null ? null : Number(row.welcomeEmailSentAt)
	};
}

async function markWelcomeEmailSent(d1: D1Database, userId: string): Promise<boolean> {
	const now = Date.now();
	const result = await d1
		.prepare(
			`UPDATE user SET welcome_email_sent_at = ?, updated_at = ?
			WHERE id = ? AND welcome_email_sent_at IS NULL`
		)
		.bind(now, now, userId)
		.run();
	return (result.meta.changes ?? 0) > 0;
}

async function subscribeUserToNewsletter(
	d1: D1Database,
	platform: App.Platform | undefined,
	row: SignupUserRow
): Promise<void> {
	const resend = getResendConfig(platform);
	if (!resend) {
		console.error('Newsletter subscribe after verification skipped: Resend is not configured.', {
			userId: row.id
		});
		return;
	}
	const topics = [...allNewsletterSubscribeTopics()];
	const firstName = firstNameOrAdventurer(row.name);
	try {
		const { contactId } = await subscribeToNewsletter(
			{ email: row.email, firstName, topics },
			resend
		);
		await upsertNewsletterSubscriber(d1, {
			email: row.email,
			resendContactId: contactId,
			firstName,
			unsubscribed: false,
			...optInsFromSubscribeTopics(topics),
			lastSyncedAt: Date.now()
		});
	} catch (cause) {
		console.error('Newsletter subscribe after email verification failed.', {
			userId: row.id,
			email: row.email,
			cause
		});
	}
}

async function sendWelcomeOnce(
	d1: D1Database,
	platform: App.Platform | undefined,
	row: SignupUserRow
): Promise<void> {
	if (row.welcomeEmailSentAt != null) return;
	const claimed = await markWelcomeEmailSent(d1, row.id);
	if (!claimed) return;

	try {
		await sendAccountWelcomeEmail(
			{
				to: row.email,
				firstName: firstNameOrAdventurer(row.name),
				newsletterOptIn: row.newsletterOptIn
			},
			platform
		);
	} catch (cause) {
		await d1
			.prepare(`UPDATE user SET welcome_email_sent_at = NULL, updated_at = ? WHERE id = ?`)
			.bind(Date.now(), row.id)
			.run();
		console.error('Welcome email after verification failed.', {
			userId: row.id,
			email: row.email,
			cause
		});
	}
}

/**
 * Runs after Better Auth marks a user's email verified (credential signups and OAuth).
 * Newsletter opt-in is only honored for users who opted in at email/password signup.
 */
export async function afterUserEmailVerified(
	d1: D1Database,
	platform: App.Platform | undefined,
	user: User
): Promise<void> {
	const row = await getSignupUserRow(d1, user.id);
	if (!row) return;

	const tasks: Promise<void>[] = [sendWelcomeOnce(d1, platform, row)];
	if (row.newsletterOptIn) {
		tasks.push(subscribeUserToNewsletter(d1, platform, row));
	}
	await Promise.all(tasks);
}
