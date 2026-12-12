import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { clientAddressKey, requireD1 } from '$lib/server/http';
import {
	optInsFromSubscribeTopics,
	upsertNewsletterSubscriber
} from '$lib/server/newsletter-subscribers';
import {
	getResendConfig,
	parseNewsletterSubscribeBody,
	subscribeToNewsletter
} from '$lib/server/newsletter';
import { consumeRateLimit } from '$lib/server/rate-limit';

const SUBSCRIBE_RATE_LIMIT = 8;
const SUBSCRIBE_RATE_WINDOW_MS = 60 * 60 * 1000;
const MAX_BODY_BYTES = 4_096;

export const POST: RequestHandler = async (event) => {
	if (event.request.headers.get('origin') !== event.url.origin) {
		return json(
			{ error: 'This request was rejected.' },
			{ status: 403, headers: { 'cache-control': 'no-store' } }
		);
	}

	const declaredLength = Number(event.request.headers.get('content-length') ?? '0');
	if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
		return json(
			{ error: 'Enter a valid email address.' },
			{ status: 400, headers: { 'cache-control': 'no-store' } }
		);
	}

	let body: unknown;
	try {
		const text = await event.request.text();
		if (text.length > MAX_BODY_BYTES) {
			return json(
				{ error: 'Enter a valid email address.' },
				{ status: 400, headers: { 'cache-control': 'no-store' } }
			);
		}
		body = JSON.parse(text) as unknown;
	} catch {
		return json(
			{ error: 'Enter a valid email address.' },
			{ status: 400, headers: { 'cache-control': 'no-store' } }
		);
	}

	const parsed = parseNewsletterSubscribeBody(body);
	if (!parsed.ok) {
		return json(
			{ error: parsed.error },
			{ status: parsed.status, headers: { 'cache-control': 'no-store' } }
		);
	}
	if (parsed.honeypot) {
		return json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
	}

	const resend = getResendConfig(event.platform);
	if (!resend) {
		return json(
			{ error: 'Newsletter signup is temporarily unavailable.' },
			{ status: 503, headers: { 'cache-control': 'no-store' } }
		);
	}

	const db = requireD1(event.platform);
	if (!db) {
		return json(
			{ error: 'Newsletter signup is temporarily unavailable.' },
			{ status: 503, headers: { 'cache-control': 'no-store' } }
		);
	}

	const allowed = await consumeRateLimit(
		db,
		clientAddressKey(event, 'newsletter-subscribe'),
		SUBSCRIBE_RATE_LIMIT,
		SUBSCRIBE_RATE_WINDOW_MS
	);
	if (!allowed) {
		return json(
			{ error: 'Too many sign-up attempts from this network. Please try again later.' },
			{ status: 429, headers: { 'cache-control': 'no-store' } }
		);
	}

	try {
		const { contactId } = await subscribeToNewsletter(
			{
				email: parsed.email,
				firstName: parsed.firstName || undefined,
				topics: parsed.topics
			},
			resend
		);
		await upsertNewsletterSubscriber(db, {
			email: parsed.email,
			resendContactId: contactId,
			firstName: parsed.firstName || null,
			unsubscribed: false,
			...optInsFromSubscribeTopics(parsed.topics),
			lastSyncedAt: Date.now()
		});
	} catch (error) {
		const message =
			error instanceof Error && error.message
				? error.message
				: 'We could not add you to the newsletter right now.';
		return json({ error: message }, { status: 502, headers: { 'cache-control': 'no-store' } });
	}

	return json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
};
