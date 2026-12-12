import { NEWSLETTER_SUBSCRIBE_TOPICS, type NewsletterSubscribeTopic } from '$lib/newsletter-shared';
import {
	ResendApiError,
	resendRequest,
	type FetchFn,
	type ResendConfig
} from '$lib/server/newsletter';

export type NewsletterSubscriberRow = {
	email: string;
	resendContactId: string | null;
	firstName: string | null;
	unsubscribed: boolean;
	adventuresOptedIn: boolean;
	toolsOptedIn: boolean;
	shopOptedIn: boolean;
	createdAt: number;
	updatedAt: number;
	lastSyncedAt: number | null;
};

export type NewsletterSubscriberSummary = {
	total: number;
	subscribed: number;
	unsubscribed: number;
	adventures: number;
	tools: number;
	shop: number;
};

export type UpsertNewsletterSubscriberInput = {
	email: string;
	resendContactId?: string | null;
	firstName?: string | null;
	unsubscribed: boolean;
	adventuresOptedIn: boolean;
	toolsOptedIn: boolean;
	shopOptedIn: boolean;
	createdAt?: number;
	lastSyncedAt?: number | null;
};

type ResendListPage<T> = {
	object: 'list';
	has_more: boolean;
	data: T[];
};

export type ResendContactListItem = {
	id: string;
	email: string;
	first_name?: string | null;
	created_at?: string;
	unsubscribed: boolean;
};

export type ResendContactTopicItem = {
	id: string;
	subscription: 'opt_in' | 'opt_out' | string;
};

function mapSubscriberRow(row: Record<string, unknown>): NewsletterSubscriberRow {
	return {
		email: String(row.email),
		resendContactId: row.resend_contact_id == null ? null : String(row.resend_contact_id),
		firstName: row.first_name == null ? null : String(row.first_name),
		unsubscribed: Boolean(Number(row.unsubscribed)),
		adventuresOptedIn: Boolean(Number(row.adventures_opted_in)),
		toolsOptedIn: Boolean(Number(row.tools_opted_in)),
		shopOptedIn: Boolean(Number(row.shop_opted_in)),
		createdAt: Number(row.created_at),
		updatedAt: Number(row.updated_at),
		lastSyncedAt: row.last_synced_at == null ? null : Number(row.last_synced_at)
	};
}

export function parseResendTimestamp(value: string | null | undefined): number | null {
	if (!value?.trim()) return null;
	const parsed = Date.parse(value);
	return Number.isFinite(parsed) ? parsed : null;
}

export function topicOptInsFromResendTopics(
	topics: ResendContactTopicItem[],
	config: ResendConfig
): Pick<UpsertNewsletterSubscriberInput, 'adventuresOptedIn' | 'toolsOptedIn' | 'shopOptedIn'> {
	const subscriptions = new Map(topics.map((topic) => [topic.id, topic.subscription]));
	return {
		adventuresOptedIn: subscriptions.get(config.topicIds.adventures) === 'opt_in',
		toolsOptedIn: subscriptions.get(config.topicIds.tools) === 'opt_in',
		shopOptedIn: subscriptions.get(config.topicIds.shop) === 'opt_in'
	};
}

export function optInsFromSubscribeTopics(
	topics: NewsletterSubscribeTopic[]
): Pick<UpsertNewsletterSubscriberInput, 'adventuresOptedIn' | 'toolsOptedIn' | 'shopOptedIn'> {
	const set = new Set(topics);
	return {
		adventuresOptedIn: set.has('adventures'),
		toolsOptedIn: set.has('tools'),
		shopOptedIn: set.has('shop')
	};
}

export async function upsertNewsletterSubscriber(
	d1: D1Database,
	input: UpsertNewsletterSubscriberInput
): Promise<void> {
	const now = Date.now();
	const createdAt = input.createdAt ?? now;
	const lastSyncedAt = input.lastSyncedAt === undefined ? now : input.lastSyncedAt;
	const email = input.email.trim().toLowerCase();

	await d1
		.prepare(
			`INSERT INTO newsletter_subscribers (
				email, resend_contact_id, first_name, unsubscribed,
				adventures_opted_in, tools_opted_in, shop_opted_in,
				created_at, updated_at, last_synced_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT(email) DO UPDATE SET
				resend_contact_id = COALESCE(excluded.resend_contact_id, newsletter_subscribers.resend_contact_id),
				first_name = CASE
					WHEN excluded.first_name IS NOT NULL AND excluded.first_name <> '' THEN excluded.first_name
					ELSE newsletter_subscribers.first_name
				END,
				unsubscribed = excluded.unsubscribed,
				adventures_opted_in = excluded.adventures_opted_in,
				tools_opted_in = excluded.tools_opted_in,
				shop_opted_in = excluded.shop_opted_in,
				updated_at = excluded.updated_at,
				last_synced_at = excluded.last_synced_at`
		)
		.bind(
			email,
			input.resendContactId ?? null,
			input.firstName?.trim() || null,
			input.unsubscribed ? 1 : 0,
			input.adventuresOptedIn ? 1 : 0,
			input.toolsOptedIn ? 1 : 0,
			input.shopOptedIn ? 1 : 0,
			createdAt,
			now,
			lastSyncedAt
		)
		.run();
}

export async function listNewsletterSubscribers(
	d1: D1Database
): Promise<NewsletterSubscriberRow[]> {
	const result = await d1
		.prepare(
			`SELECT email, resend_contact_id, first_name, unsubscribed,
				adventures_opted_in, tools_opted_in, shop_opted_in,
				created_at, updated_at, last_synced_at
			FROM newsletter_subscribers
			ORDER BY created_at DESC`
		)
		.all<Record<string, unknown>>();

	return (result.results ?? []).map(mapSubscriberRow);
}

export async function summarizeNewsletterSubscribers(
	d1: D1Database
): Promise<NewsletterSubscriberSummary> {
	const row = await d1
		.prepare(
			`SELECT
				COUNT(*) AS total,
				SUM(CASE WHEN unsubscribed = 0 THEN 1 ELSE 0 END) AS subscribed,
				SUM(CASE WHEN unsubscribed = 1 THEN 1 ELSE 0 END) AS unsubscribed,
				SUM(CASE WHEN unsubscribed = 0 AND adventures_opted_in = 1 THEN 1 ELSE 0 END) AS adventures,
				SUM(CASE WHEN unsubscribed = 0 AND tools_opted_in = 1 THEN 1 ELSE 0 END) AS tools,
				SUM(CASE WHEN unsubscribed = 0 AND shop_opted_in = 1 THEN 1 ELSE 0 END) AS shop
			FROM newsletter_subscribers`
		)
		.first<Record<string, unknown>>();

	return {
		total: Number(row?.total ?? 0),
		subscribed: Number(row?.subscribed ?? 0),
		unsubscribed: Number(row?.unsubscribed ?? 0),
		adventures: Number(row?.adventures ?? 0),
		tools: Number(row?.tools ?? 0),
		shop: Number(row?.shop ?? 0)
	};
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function resendRequestWithRetry<T>(
	config: ResendConfig,
	path: string,
	init: { method?: string; body?: string; fetchFn?: FetchFn } = {},
	options: { maxAttempts?: number } = {}
): Promise<T> {
	const maxAttempts = options.maxAttempts ?? 5;
	let attempt = 0;
	while (attempt < maxAttempts) {
		try {
			return await resendRequest<T>(config, path, init);
		} catch (error) {
			attempt += 1;
			if (error instanceof ResendApiError && error.status === 429 && attempt < maxAttempts) {
				await sleep(300 * attempt);
				continue;
			}
			throw error;
		}
	}
	throw new Error('Resend request failed after retries.');
}

export async function listAllResendContacts(
	config: ResendConfig,
	options: { fetchFn?: FetchFn; segmentId?: string | null } = {}
): Promise<ResendContactListItem[]> {
	const contacts: ResendContactListItem[] = [];
	let after: string | undefined;

	while (true) {
		const params = new URLSearchParams({ limit: '100' });
		const segmentId = options.segmentId ?? config.segmentId;
		if (segmentId) params.set('segment_id', segmentId);
		if (after) params.set('after', after);

		const page = await resendRequestWithRetry<ResendListPage<ResendContactListItem>>(
			config,
			`/contacts?${params.toString()}`,
			{ fetchFn: options.fetchFn }
		);

		contacts.push(...page.data);
		if (!page.has_more || page.data.length === 0) break;
		after = page.data[page.data.length - 1]?.id;
		if (!after) break;
	}

	return contacts;
}

export async function fetchResendContactTopics(
	config: ResendConfig,
	contact: Pick<ResendContactListItem, 'id' | 'email'>,
	options: { fetchFn?: FetchFn } = {}
): Promise<ResendContactTopicItem[]> {
	const identifier = encodeURIComponent(contact.id || contact.email);
	const page = await resendRequestWithRetry<ResendListPage<ResendContactTopicItem>>(
		config,
		`/contacts/${identifier}/topics`,
		{ fetchFn: options.fetchFn }
	);
	return page.data;
}

export async function runWithConcurrency<T>(
	items: T[],
	concurrency: number,
	worker: (item: T, index: number) => Promise<void>
): Promise<void> {
	if (items.length === 0) return;
	let cursor = 0;
	const poolSize = Math.min(Math.max(1, concurrency), items.length);

	async function runWorker() {
		while (cursor < items.length) {
			const index = cursor;
			cursor += 1;
			await worker(items[index], index);
		}
	}

	await Promise.all(Array.from({ length: poolSize }, () => runWorker()));
}

export type SyncNewsletterSubscribersResult = {
	synced: number;
};

export async function syncNewsletterSubscribersFromResend(
	d1: D1Database,
	config: ResendConfig,
	options: { fetchFn?: FetchFn; topicConcurrency?: number } = {}
): Promise<SyncNewsletterSubscribersResult> {
	const contacts = await listAllResendContacts(config, options);
	const syncedAt = Date.now();
	let synced = 0;

	await runWithConcurrency(contacts, options.topicConcurrency ?? 3, async (contact) => {
		const topics = await fetchResendContactTopics(config, contact, options);
		const optIns = topicOptInsFromResendTopics(topics, config);

		await upsertNewsletterSubscriber(d1, {
			email: contact.email.trim().toLowerCase(),
			resendContactId: contact.id,
			firstName: contact.first_name?.trim() || null,
			unsubscribed: Boolean(contact.unsubscribed),
			...optIns,
			createdAt: parseResendTimestamp(contact.created_at) ?? syncedAt,
			lastSyncedAt: syncedAt
		});
		synced += 1;
	});

	return { synced };
}

export { NEWSLETTER_SUBSCRIBE_TOPICS };
