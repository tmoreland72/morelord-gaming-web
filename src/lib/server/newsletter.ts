import { env } from '$env/dynamic/private';
import {
	NEWSLETTER_SUBSCRIBE_TOPICS,
	type NewsletterIssueTopic,
	type NewsletterSubscribeTopic
} from '$lib/newsletter-shared';
import { escapeHtml, readOptionalEnv, stripControls } from '$lib/server/page-share';

export {
	NEWSLETTER_SUBSCRIBE_TOPICS,
	type NewsletterIssueTopic,
	type NewsletterSubscribeTopic
} from '$lib/newsletter-shared';
export { topicLabel } from '$lib/newsletter-shared';

export const RESEND_API = 'https://api.resend.com';

export const DEFAULT_RESEND_NEWSLETTER_SEGMENT_ID = 'ea5d5e23-7f37-432b-9867-b09cc2fb6a03';
export const DEFAULT_RESEND_TOPIC_ADVENTURES_ID = 'ef4328dd-8d1a-445c-bf05-222ef5edc63a';
export const DEFAULT_RESEND_TOPIC_TOOLS_ID = '1ffa3936-0264-49ae-91c7-a5415d51b5d4';
export const DEFAULT_RESEND_TOPIC_SHOP_ID = '8d723cb0-ad3a-4067-89a1-3516d35b27a1';
export const DEFAULT_RESEND_FROM_EMAIL = 'Morelord Gaming <chuck@morelordgaming.com>';

export type NewsletterRow = {
	id: string;
	slug: string;
	title: string;
	subject: string;
	previewText: string | null;
	topic: NewsletterIssueTopic;
	bodyMarkdown: string;
	status: 'draft' | 'published';
	publishedAt: number | null;
	resendBroadcastId: string | null;
	broadcastSentAt: number | null;
	createdAt: number;
	updatedAt: number;
};

export type ResendConfig = {
	apiKey: string;
	segmentId: string;
	topicIds: Record<NewsletterSubscribeTopic, string>;
	fromEmail: string;
};

export type FetchFn = typeof fetch;

const EMAIL_PATTERN =
	/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export class ResendApiError extends Error {
	constructor(
		readonly status: number,
		readonly payload: unknown
	) {
		const message =
			typeof payload === 'object' &&
			payload !== null &&
			'message' in payload &&
			typeof (payload as { message: unknown }).message === 'string'
				? (payload as { message: string }).message
				: `Resend request failed (${status}).`;
		super(message);
		this.name = 'ResendApiError';
	}
}

export function getResendConfig(platform: App.Platform | undefined): ResendConfig | null {
	const apiKey = readOptionalEnv(platform, 'RESEND_API_KEY') || env.RESEND_API_KEY?.trim() || '';
	if (!apiKey) return null;
	return {
		apiKey,
		segmentId:
			readOptionalEnv(platform, 'RESEND_NEWSLETTER_SEGMENT_ID') ||
			DEFAULT_RESEND_NEWSLETTER_SEGMENT_ID,
		topicIds: {
			adventures:
				readOptionalEnv(platform, 'RESEND_TOPIC_ADVENTURES_ID') ||
				DEFAULT_RESEND_TOPIC_ADVENTURES_ID,
			tools: readOptionalEnv(platform, 'RESEND_TOPIC_TOOLS_ID') || DEFAULT_RESEND_TOPIC_TOOLS_ID,
			shop: readOptionalEnv(platform, 'RESEND_TOPIC_SHOP_ID') || DEFAULT_RESEND_TOPIC_SHOP_ID
		},
		fromEmail: readOptionalEnv(platform, 'RESEND_FROM_EMAIL') || DEFAULT_RESEND_FROM_EMAIL
	};
}

export function isResendConfigured(platform: App.Platform | undefined): boolean {
	return getResendConfig(platform) !== null;
}

export function resendTopicIdForIssue(
	config: ResendConfig,
	topic: NewsletterIssueTopic
): string | null {
	if (topic === 'all') return null;
	return config.topicIds[topic];
}

export function slugifyNewsletterTitle(title: string): string {
	return title
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 80);
}

function inlineMarkdown(text: string): string {
	const codes: string[] = [];
	const withCodes = text.replace(/`([^`]+)`/g, (_match, code: string) => {
		codes.push(escapeHtml(code));
		return `@@CODE${codes.length - 1}@@`;
	});

	let html = escapeHtml(withCodes);
	html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
	html = html.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
	html = html.replace(
		/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
		(_match, label: string, href: string) =>
			`<a href="${escapeHtml(href)}" rel="noreferrer noopener">${label}</a>`
	);
	html = html.replace(
		/@@CODE(\d+)@@/g,
		(_match, index: string) => `<code>${codes[Number(index)]}</code>`
	);
	return html;
}

/** Safe Markdown subset for newsletter bodies (web + email). Raw HTML in source is escaped. */
export function renderNewsletterMarkdown(value: string | null | undefined): string {
	if (!value?.trim()) return '';

	const normalized = value.replace(/\r\n/g, '\n').trim();
	const blocks = normalized.split(/\n{2,}/);
	const parts: string[] = [];

	for (const block of blocks) {
		const lines = block.split('\n').map((line) => line.trimEnd());
		const nonEmpty = lines.filter((line) => line.trim().length > 0);
		if (nonEmpty.length === 0) continue;

		const heading = nonEmpty[0].match(/^(#{1,3})\s+(.+)$/);
		if (heading && nonEmpty.length === 1) {
			const level = heading[1].length;
			const tag = level === 1 ? 'h2' : level === 2 ? 'h3' : 'h4';
			parts.push(`<${tag}>${inlineMarkdown(heading[2])}</${tag}>`);
			continue;
		}

		if (nonEmpty.every((line) => /^[-*]\s+/.test(line))) {
			parts.push(
				`<ul>${nonEmpty
					.map((line) => `<li>${inlineMarkdown(line.replace(/^[-*]\s+/, ''))}</li>`)
					.join('')}</ul>`
			);
			continue;
		}

		if (nonEmpty.every((line) => /^\d+\.\s+/.test(line))) {
			parts.push(
				`<ol>${nonEmpty
					.map((line) => `<li>${inlineMarkdown(line.replace(/^\d+\.\s+/, ''))}</li>`)
					.join('')}</ol>`
			);
			continue;
		}

		parts.push(`<p>${inlineMarkdown(nonEmpty.join(' '))}</p>`);
	}

	return parts.join('\n');
}

export function wrapNewsletterEmailHtml(bodyHtml: string, previewText?: string | null): string {
	const preview = previewText?.trim()
		? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(previewText.trim())}</div>`
		: '';

	return `${preview}<div style="font-family:Georgia,'Times New Roman',serif;background:#1a120c;color:#e8dfd0;padding:24px;"><div style="max-width:640px;margin:0 auto;background:#21180f;border:1px solid #c9a22755;border-radius:8px;padding:28px;">${bodyHtml}<hr style="border:0;border-top:1px solid #c9a22744;margin:28px 0 16px;" /><p style="font-size:13px;color:#a89882;margin:0;">You are receiving this because you subscribed at <a href="https://morelordgaming.com/newsletter" style="color:#e5a62d;">morelordgaming.com/newsletter</a>.</p><p style="font-size:13px;color:#a89882;margin:12px 0 0;"><a href="{{{RESEND_UNSUBSCRIBE_URL}}}" style="color:#e5a62d;">Unsubscribe</a></p></div></div>`;
}

export function buildTopicSubscriptions(
	selected: NewsletterSubscribeTopic[],
	config: ResendConfig
): Array<{ id: string; subscription: 'opt_in' | 'opt_out' }> {
	const set = new Set(selected);
	return NEWSLETTER_SUBSCRIBE_TOPICS.map((topic) => ({
		id: config.topicIds[topic],
		subscription: set.has(topic) ? 'opt_in' : 'opt_out'
	}));
}

export async function resendRequest<T>(
	config: ResendConfig,
	path: string,
	init: { method?: string; body?: string; fetchFn?: FetchFn }
): Promise<T> {
	const fetchFn = init.fetchFn ?? fetch;
	const response = await fetchFn(`${RESEND_API}${path}`, {
		method: init.method ?? 'GET',
		headers: {
			Authorization: `Bearer ${config.apiKey}`,
			'Content-Type': 'application/json'
		},
		body: init.body
	});

	const payload: unknown = await response.json().catch(() => null);

	if (!response.ok) throw new ResendApiError(response.status, payload);
	return payload as T;
}

function contactAlreadyExists(error: ResendApiError): boolean {
	if (error.status === 409) return true;
	if (error.status !== 422) return false;
	const message = error.message.toLowerCase();
	return message.includes('already') || message.includes('exist');
}

async function ensureContactInSegment(
	config: ResendConfig,
	email: string,
	fetchFn?: FetchFn
): Promise<void> {
	const encoded = encodeURIComponent(email);
	try {
		await resendRequest(config, `/contacts/${encoded}/segments/${config.segmentId}`, {
			method: 'POST',
			body: '{}',
			fetchFn
		});
	} catch (error) {
		if (!(error instanceof ResendApiError) || error.status < 500) return;
		throw error;
	}
}

export async function subscribeToNewsletter(
	input: {
		email: string;
		firstName?: string;
		topics: NewsletterSubscribeTopic[];
	},
	config: ResendConfig,
	options: { fetchFn?: FetchFn } = {}
): Promise<{ contactId: string }> {
	if (input.topics.length === 0) throw new Error('Select at least one newsletter topic.');
	const topics = buildTopicSubscriptions(input.topics, config);
	const firstName = input.firstName?.trim();
	const createBody = {
		email: input.email,
		...(firstName ? { first_name: firstName } : {}),
		unsubscribed: false,
		segments: [{ id: config.segmentId }],
		topics
	};

	try {
		const payload = await resendRequest<{ id: string }>(config, '/contacts', {
			method: 'POST',
			body: JSON.stringify(createBody),
			fetchFn: options.fetchFn
		});
		return { contactId: payload.id };
	} catch (error) {
		if (!(error instanceof ResendApiError) || !contactAlreadyExists(error)) throw error;
		const encoded = encodeURIComponent(input.email);
		await resendRequest(config, `/contacts/${encoded}`, {
			method: 'PATCH',
			body: JSON.stringify({
				...(firstName ? { first_name: firstName } : {}),
				unsubscribed: false
			}),
			fetchFn: options.fetchFn
		});
		await resendRequest(config, `/contacts/${encoded}/topics`, {
			method: 'PATCH',
			body: JSON.stringify(topics),
			fetchFn: options.fetchFn
		});
		await ensureContactInSegment(config, input.email, options.fetchFn);
		const contact = await resendRequest<{ id: string }>(config, `/contacts/${encoded}`, {
			fetchFn: options.fetchFn
		});
		return { contactId: contact.id };
	}
}

export async function sendTestNewsletterEmail(
	input: {
		to: string;
		subject: string;
		previewText?: string | null;
		bodyMarkdown: string;
	},
	config: ResendConfig,
	options: { fetchFn?: FetchFn } = {}
): Promise<string> {
	const bodyHtml = renderNewsletterMarkdown(input.bodyMarkdown);
	const html = wrapNewsletterEmailHtml(bodyHtml, input.previewText);
	const payload = await resendRequest<{ id: string }>(config, '/emails', {
		method: 'POST',
		body: JSON.stringify({
			from: config.fromEmail,
			to: [input.to],
			subject: input.subject,
			html
		}),
		fetchFn: options.fetchFn
	});
	return payload.id;
}

export async function createResendBroadcast(
	input: {
		name: string;
		subject: string;
		previewText?: string | null;
		bodyMarkdown: string;
		topic: NewsletterIssueTopic;
	},
	config: ResendConfig,
	options: { fetchFn?: FetchFn } = {}
): Promise<string> {
	const bodyHtml = renderNewsletterMarkdown(input.bodyMarkdown);
	const html = wrapNewsletterEmailHtml(bodyHtml, input.previewText);
	const topicId = resendTopicIdForIssue(config, input.topic);
	const body: Record<string, unknown> = {
		segment_id: config.segmentId,
		from: config.fromEmail,
		subject: input.subject,
		html,
		name: input.name
	};
	if (topicId) body.topic_id = topicId;

	const payload = await resendRequest<{ id: string }>(config, '/broadcasts', {
		method: 'POST',
		body: JSON.stringify(body),
		fetchFn: options.fetchFn
	});
	return payload.id;
}

export async function sendResendBroadcast(
	broadcastId: string,
	config: ResendConfig,
	options: { fetchFn?: FetchFn } = {}
): Promise<string> {
	const payload = await resendRequest<{ id: string }>(config, `/broadcasts/${broadcastId}/send`, {
		method: 'POST',
		body: '{}',
		fetchFn: options.fetchFn
	});
	return payload.id;
}

export type ParsedNewsletterSubscribe =
	| { ok: false; status: number; error: string }
	| { ok: true; honeypot: true }
	| {
			ok: true;
			honeypot: false;
			email: string;
			firstName: string;
			topics: NewsletterSubscribeTopic[];
	  };

export function parseNewsletterSubscribeBody(body: unknown): ParsedNewsletterSubscribe {
	if (!body || typeof body !== 'object') {
		return { ok: false, status: 400, error: 'Enter a valid email address.' };
	}
	const record = body as Record<string, unknown>;
	const website = record.website;
	const honeypotFilled =
		typeof website === 'string' ? website.trim().length > 0 : website != null && website !== false;
	if (honeypotFilled) return { ok: true, honeypot: true };

	const email = typeof record.email === 'string' ? record.email.trim().toLowerCase() : '';
	const firstName =
		typeof record.firstName === 'string' ? stripControls(record.firstName).trim().slice(0, 80) : '';
	const topicsInput = record.topics;

	if (!email || email.length > 254 || /[\s<>]/.test(email) || !EMAIL_PATTERN.test(email)) {
		return { ok: false, status: 400, error: 'Enter a valid email address.' };
	}

	let topics: NewsletterSubscribeTopic[] = [];
	if (Array.isArray(topicsInput)) {
		topics = topicsInput
			.filter((value): value is string => typeof value === 'string')
			.map((value) => value.trim())
			.filter((value): value is NewsletterSubscribeTopic =>
				(NEWSLETTER_SUBSCRIBE_TOPICS as readonly string[]).includes(value)
			);
	}

	if (topics.length === 0) {
		return { ok: false, status: 400, error: 'Select at least one newsletter list.' };
	}

	return { ok: true, honeypot: false, email, firstName, topics: [...new Set(topics)] };
}

function mapNewsletterRow(row: Record<string, unknown>): NewsletterRow {
	return {
		id: String(row.id),
		slug: String(row.slug),
		title: String(row.title),
		subject: String(row.subject),
		previewText: row.preview_text == null ? null : String(row.preview_text),
		topic: row.topic as NewsletterIssueTopic,
		bodyMarkdown: String(row.body_markdown),
		status: row.status as 'draft' | 'published',
		publishedAt: row.published_at == null ? null : Number(row.published_at),
		resendBroadcastId: row.resend_broadcast_id == null ? null : String(row.resend_broadcast_id),
		broadcastSentAt: row.broadcast_sent_at == null ? null : Number(row.broadcast_sent_at),
		createdAt: Number(row.created_at),
		updatedAt: Number(row.updated_at)
	};
}

export async function listNewsletters(
	d1: D1Database,
	options: {
		status?: 'draft' | 'published';
		topic?: NewsletterIssueTopic | 'all-filter';
		admin?: boolean;
	} = {}
): Promise<NewsletterRow[]> {
	let sql = `SELECT id, slug, title, subject, preview_text, topic, body_markdown, status,
		published_at, resend_broadcast_id, broadcast_sent_at, created_at, updated_at
		FROM newsletters`;
	const binds: unknown[] = [];
	const clauses: string[] = [];

	if (!options.admin) {
		clauses.push('status = ?');
		binds.push('published');
	} else if (options.status) {
		clauses.push('status = ?');
		binds.push(options.status);
	}

	if (options.topic && options.topic !== 'all-filter' && options.topic !== 'all') {
		clauses.push('(topic = ? OR topic = ?)');
		binds.push(options.topic, 'all');
	}

	if (clauses.length) sql += ` WHERE ${clauses.join(' AND ')}`;
	sql += ' ORDER BY COALESCE(published_at, created_at) DESC';

	const result = await d1
		.prepare(sql)
		.bind(...binds)
		.all<Record<string, unknown>>();
	return (result.results ?? []).map(mapNewsletterRow);
}

export async function getNewsletterBySlug(
	d1: D1Database,
	slug: string
): Promise<NewsletterRow | null> {
	const row = await d1
		.prepare(
			`SELECT id, slug, title, subject, preview_text, topic, body_markdown, status,
				published_at, resend_broadcast_id, broadcast_sent_at, created_at, updated_at
			FROM newsletters WHERE slug = ? LIMIT 1`
		)
		.bind(slug)
		.first<Record<string, unknown>>();
	return row ? mapNewsletterRow(row) : null;
}

export async function getNewsletterById(d1: D1Database, id: string): Promise<NewsletterRow | null> {
	const row = await d1
		.prepare(
			`SELECT id, slug, title, subject, preview_text, topic, body_markdown, status,
				published_at, resend_broadcast_id, broadcast_sent_at, created_at, updated_at
			FROM newsletters WHERE id = ? LIMIT 1`
		)
		.bind(id)
		.first<Record<string, unknown>>();
	return row ? mapNewsletterRow(row) : null;
}

export type NewsletterWriteInput = {
	title: string;
	slug: string;
	subject: string;
	previewText: string | null;
	topic: NewsletterIssueTopic;
	bodyMarkdown: string;
	status: 'draft' | 'published';
};

export async function insertNewsletter(
	d1: D1Database,
	input: NewsletterWriteInput
): Promise<string> {
	const id = crypto.randomUUID();
	const now = Date.now();
	const publishedAt = input.status === 'published' ? now : null;
	await d1
		.prepare(
			`INSERT INTO newsletters (
				id, slug, title, subject, preview_text, topic, body_markdown, status,
				published_at, resend_broadcast_id, broadcast_sent_at, created_at, updated_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`
		)
		.bind(
			id,
			input.slug,
			input.title,
			input.subject,
			input.previewText,
			input.topic,
			input.bodyMarkdown,
			input.status,
			publishedAt,
			now,
			now
		)
		.run();
	return id;
}

export async function updateNewsletter(
	d1: D1Database,
	id: string,
	input: NewsletterWriteInput,
	existing: NewsletterRow
): Promise<void> {
	const now = Date.now();
	const publishedAt = input.status === 'published' ? (existing.publishedAt ?? now) : null;
	await d1
		.prepare(
			`UPDATE newsletters SET slug = ?, title = ?, subject = ?, preview_text = ?, topic = ?,
				body_markdown = ?, status = ?, published_at = ?, updated_at = ? WHERE id = ?`
		)
		.bind(
			input.slug,
			input.title,
			input.subject,
			input.previewText,
			input.topic,
			input.bodyMarkdown,
			input.status,
			publishedAt,
			now,
			id
		)
		.run();
}

export async function setNewsletterPublished(
	d1: D1Database,
	id: string,
	published: boolean
): Promise<void> {
	const now = Date.now();
	await d1
		.prepare(`UPDATE newsletters SET status = ?, published_at = ?, updated_at = ? WHERE id = ?`)
		.bind(published ? 'published' : 'draft', published ? now : null, now, id)
		.run();
}

export async function setNewsletterBroadcastId(
	d1: D1Database,
	id: string,
	broadcastId: string
): Promise<void> {
	await d1
		.prepare(`UPDATE newsletters SET resend_broadcast_id = ?, updated_at = ? WHERE id = ?`)
		.bind(broadcastId, Date.now(), id)
		.run();
}

export async function setNewsletterBroadcastSent(d1: D1Database, id: string): Promise<void> {
	const now = Date.now();
	await d1
		.prepare(`UPDATE newsletters SET broadcast_sent_at = ?, updated_at = ? WHERE id = ?`)
		.bind(now, now, id)
		.run();
}

export async function isNewsletterSlugTaken(
	d1: D1Database,
	slug: string,
	excludeId?: string
): Promise<boolean> {
	const row = await d1
		.prepare(`SELECT id FROM newsletters WHERE slug = ? LIMIT 1`)
		.bind(slug)
		.first<{ id: string }>();
	if (!row) return false;
	return excludeId ? row.id !== excludeId : true;
}

export function broadcastStatusLabel(row: NewsletterRow): 'Not sent' | 'Draft created' | 'Sent' {
	if (row.broadcastSentAt) return 'Sent';
	if (row.resendBroadcastId) return 'Draft created';
	return 'Not sent';
}
