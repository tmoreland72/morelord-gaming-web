import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	DEFAULT_RESEND_TOPIC_ADVENTURES_ID,
	DEFAULT_RESEND_TOPIC_SHOP_ID,
	DEFAULT_RESEND_TOPIC_TOOLS_ID,
	type ResendConfig
} from './newsletter';
import {
	fetchResendContactTopics,
	listAllResendContacts,
	listNewsletterSubscribers,
	syncNewsletterSubscribersFromResend,
	topicOptInsFromResendTopics,
	upsertNewsletterSubscriber
} from './newsletter-subscribers';

const config: ResendConfig = {
	apiKey: 're_test_key',
	segmentId: 'segment-1',
	topicIds: {
		adventures: DEFAULT_RESEND_TOPIC_ADVENTURES_ID,
		tools: DEFAULT_RESEND_TOPIC_TOOLS_ID,
		shop: DEFAULT_RESEND_TOPIC_SHOP_ID
	},
	fromEmail: 'test@example.com'
};

let sqlite: DatabaseSync;
let db: D1Database;

function jsonResponse(status: number, body: unknown): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json' }
	});
}

beforeEach(() => {
	sqlite = new DatabaseSync(':memory:');
	sqlite.exec(readFileSync('migrations/0029_newsletter_subscribers.sql', 'utf8'));
	db = {
		prepare(sql: string) {
			const statement = (params: SQLInputValue[] = []) => ({
				async run() {
					sqlite.prepare(sql).run(...params);
					return { meta: { changes: 1 } };
				},
				async first<T>() {
					return (sqlite.prepare(sql).get(...params) as T | undefined) ?? null;
				},
				async all<T>() {
					return { results: sqlite.prepare(sql).all(...params) as T[] };
				}
			});

			return {
				bind(...values: unknown[]) {
					return statement(values as SQLInputValue[]);
				},
				...statement()
			};
		}
	} as unknown as D1Database;
});

describe('topicOptInsFromResendTopics', () => {
	it('maps known Resend topic ids to opt-in flags', () => {
		const optIns = topicOptInsFromResendTopics(
			[
				{ id: DEFAULT_RESEND_TOPIC_ADVENTURES_ID, subscription: 'opt_in' },
				{ id: DEFAULT_RESEND_TOPIC_TOOLS_ID, subscription: 'opt_out' },
				{ id: DEFAULT_RESEND_TOPIC_SHOP_ID, subscription: 'opt_in' }
			],
			config
		);
		expect(optIns).toEqual({
			adventuresOptedIn: true,
			toolsOptedIn: false,
			shopOptedIn: true
		});
	});
});

describe('upsertNewsletterSubscriber', () => {
	it('inserts and updates subscriber rows in D1', async () => {
		await upsertNewsletterSubscriber(db, {
			email: 'Reader@Example.com',
			resendContactId: 'contact-1',
			firstName: 'Alex',
			unsubscribed: false,
			adventuresOptedIn: true,
			toolsOptedIn: false,
			shopOptedIn: true,
			lastSyncedAt: 1000
		});

		let rows = await listNewsletterSubscribers(db);
		expect(rows).toHaveLength(1);
		expect(rows[0]?.email).toBe('reader@example.com');
		expect(rows[0]?.firstName).toBe('Alex');
		expect(rows[0]?.adventuresOptedIn).toBe(true);

		await upsertNewsletterSubscriber(db, {
			email: 'reader@example.com',
			resendContactId: 'contact-1',
			firstName: 'Alexandra',
			unsubscribed: true,
			adventuresOptedIn: false,
			toolsOptedIn: false,
			shopOptedIn: false,
			lastSyncedAt: 2000
		});

		rows = await listNewsletterSubscribers(db);
		expect(rows[0]?.firstName).toBe('Alexandra');
		expect(rows[0]?.unsubscribed).toBe(true);
		expect(rows[0]?.lastSyncedAt).toBe(2000);
	});
});

describe('listAllResendContacts', () => {
	it('paginates through Resend contact pages', async () => {
		const fetchFn = vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input);
			if (url.includes('after=contact-1')) {
				return jsonResponse(200, {
					object: 'list',
					has_more: false,
					data: [{ id: 'contact-2', email: 'b@example.com', unsubscribed: false }]
				});
			}
			return jsonResponse(200, {
				object: 'list',
				has_more: true,
				data: [{ id: 'contact-1', email: 'a@example.com', unsubscribed: false }]
			});
		});

		const contacts = await listAllResendContacts(config, { fetchFn });
		expect(contacts).toHaveLength(2);
		expect(fetchFn).toHaveBeenCalledTimes(2);
	});
});

describe('fetchResendContactTopics', () => {
	it('retries on HTTP 429 before succeeding', async () => {
		let attempts = 0;
		const fetchFn = vi.fn(async () => {
			attempts += 1;
			if (attempts === 1) {
				return jsonResponse(429, { message: 'Rate limit exceeded' });
			}
			return jsonResponse(200, {
				object: 'list',
				has_more: false,
				data: [{ id: DEFAULT_RESEND_TOPIC_TOOLS_ID, subscription: 'opt_in' }]
			});
		});

		const topics = await fetchResendContactTopics(
			config,
			{ id: 'contact-1', email: 'a@example.com' },
			{ fetchFn }
		);
		expect(topics).toHaveLength(1);
		expect(attempts).toBe(2);
	});
});

describe('syncNewsletterSubscribersFromResend', () => {
	it('upserts contacts and topic preferences into D1', async () => {
		const fetchFn = vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input);
			if (url.includes('/contacts?') && url.includes('segment_id=segment-1')) {
				return jsonResponse(200, {
					object: 'list',
					has_more: false,
					data: [
						{
							id: 'contact-1',
							email: 'reader@example.com',
							first_name: 'Reader',
							unsubscribed: false,
							created_at: '2026-01-02T12:00:00.000Z'
						}
					]
				});
			}
			if (url.includes('/topics')) {
				return jsonResponse(200, {
					object: 'list',
					has_more: false,
					data: [
						{ id: DEFAULT_RESEND_TOPIC_ADVENTURES_ID, subscription: 'opt_in' },
						{ id: DEFAULT_RESEND_TOPIC_TOOLS_ID, subscription: 'opt_in' },
						{ id: DEFAULT_RESEND_TOPIC_SHOP_ID, subscription: 'opt_out' }
					]
				});
			}
			throw new Error(`Unexpected URL: ${url}`);
		});

		const result = await syncNewsletterSubscribersFromResend(db, config, {
			fetchFn,
			topicConcurrency: 1
		});

		expect(result.synced).toBe(1);
		const rows = await listNewsletterSubscribers(db);
		expect(rows[0]).toMatchObject({
			email: 'reader@example.com',
			firstName: 'Reader',
			unsubscribed: false,
			adventuresOptedIn: true,
			toolsOptedIn: true,
			shopOptedIn: false
		});
	});
});
