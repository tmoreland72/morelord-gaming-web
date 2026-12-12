import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	DEFAULT_RESEND_FROM_EMAIL,
	DEFAULT_RESEND_NEWSLETTER_SEGMENT_ID,
	DEFAULT_RESEND_TOPIC_ADVENTURES_ID,
	DEFAULT_RESEND_TOPIC_SHOP_ID,
	DEFAULT_RESEND_TOPIC_TOOLS_ID,
	ResendApiError,
	buildTopicSubscriptions,
	createResendBroadcast,
	parseNewsletterSubscribeBody,
	renderNewsletterMarkdown,
	subscribeToNewsletter,
	type ResendConfig,
	wrapNewsletterEmailHtml
} from './newsletter';

const config: ResendConfig = {
	apiKey: 're_test_key',
	segmentId: DEFAULT_RESEND_NEWSLETTER_SEGMENT_ID,
	topicIds: {
		adventures: DEFAULT_RESEND_TOPIC_ADVENTURES_ID,
		tools: DEFAULT_RESEND_TOPIC_TOOLS_ID,
		shop: DEFAULT_RESEND_TOPIC_SHOP_ID
	},
	fromEmail: DEFAULT_RESEND_FROM_EMAIL
};

function jsonResponse(status: number, body: unknown): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json' }
	});
}

describe('renderNewsletterMarkdown', () => {
	it('renders headings, lists, and inline formatting safely', () => {
		const html = renderNewsletterMarkdown(
			`# Welcome\n\nHello **world** and [Docs](https://example.com).\n\n- first\n- second`
		);
		expect(html).toContain('<h2>Welcome</h2>');
		expect(html).toContain('<strong>world</strong>');
		expect(html).toContain('href="https://example.com"');
		expect(html).toContain('<ul><li>first</li><li>second</li></ul>');
		expect(html).not.toContain('<script');
	});
});

describe('wrapNewsletterEmailHtml', () => {
	it('includes the Resend unsubscribe placeholder', () => {
		expect(wrapNewsletterEmailHtml('<p>Hi</p>')).toContain('{{{RESEND_UNSUBSCRIBE_URL}}}');
	});
});

describe('parseNewsletterSubscribeBody', () => {
	it('accepts honeypot silently', () => {
		expect(
			parseNewsletterSubscribeBody({ email: 'a@b.com', website: 'spam', topics: ['tools'] }).ok
		).toBe(true);
	});

	it('requires at least one topic', () => {
		const parsed = parseNewsletterSubscribeBody({ email: 'reader@example.com', topics: [] });
		expect(parsed.ok).toBe(false);
		if (!parsed.ok) expect(parsed.status).toBe(400);
	});
});

describe('buildTopicSubscriptions', () => {
	it('opts in all three topics when all are selected', () => {
		const topics = buildTopicSubscriptions(['adventures', 'tools', 'shop'], config);
		expect(topics.every((topic) => topic.subscription === 'opt_in')).toBe(true);
		expect(topics).toHaveLength(3);
	});
});

describe('subscribeToNewsletter', () => {
	let calls: Array<{ url: string; method: string; body?: string }>;

	beforeEach(() => {
		calls = [];
	});

	it('creates a new contact with segment and topic preferences', async () => {
		const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
			const url = String(input);
			calls.push({ url, method: init?.method ?? 'GET', body: init?.body as string | undefined });
			return jsonResponse(200, { id: 'contact-1' });
		});

		const result = await subscribeToNewsletter(
			{ email: 'reader@example.com', firstName: 'Alex', topics: ['tools', 'shop'] },
			config,
			{ fetchFn }
		);

		expect(result.contactId).toBe('contact-1');
		expect(calls[0]?.url).toBe('https://api.resend.com/contacts');
		expect(calls[0]?.method).toBe('POST');
		const body = JSON.parse(calls[0]?.body ?? '{}') as {
			segments: Array<{ id: string }>;
			topics: Array<{ id: string; subscription: string }>;
		};
		expect(body.segments[0]?.id).toBe(DEFAULT_RESEND_NEWSLETTER_SEGMENT_ID);
		expect(
			body.topics.find((topic) => topic.id === DEFAULT_RESEND_TOPIC_TOOLS_ID)?.subscription
		).toBe('opt_in');
		expect(
			body.topics.find((topic) => topic.id === DEFAULT_RESEND_TOPIC_ADVENTURES_ID)?.subscription
		).toBe('opt_out');
	});

	it('updates an existing contact when create fails', async () => {
		const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
			const url = String(input);
			calls.push({ url, method: init?.method ?? 'GET', body: init?.body as string | undefined });
			if (url.endsWith('/contacts') && init?.method === 'POST') {
				return jsonResponse(409, { message: 'Contact already exists' });
			}
			return jsonResponse(200, { id: 'ok' });
		});

		const result = await subscribeToNewsletter({ email: 'reader@example.com', topics: ['adventures'] }, config, {
			fetchFn
		});

		expect(result.contactId).toBe('ok');
		expect(calls.some((call) => call.method === 'PATCH' && call.url.includes('/topics'))).toBe(
			true
		);
		expect(calls.some((call) => call.method === 'GET' && call.url.includes('/contacts/'))).toBe(
			true
		);
	});

	it('surfaces Resend API errors', async () => {
		const fetchFn = vi.fn(async () => jsonResponse(500, { message: 'Server error' }));
		await expect(
			subscribeToNewsletter({ email: 'reader@example.com', topics: ['shop'] }, config, { fetchFn })
		).rejects.toBeInstanceOf(ResendApiError);
	});
});

describe('createResendBroadcast', () => {
	it('sends segment, html, unsubscribe link, and topic_id for topic issues', async () => {
		let capturedBody: Record<string, unknown> = {};
		const fetchFn = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
			capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
			return jsonResponse(200, { id: 'broadcast-1' });
		});

		await createResendBroadcast(
			{
				name: 'March Tools update',
				subject: 'New Craftworks guide',
				bodyMarkdown: '## Hello\n\nTry **Craftworks**.',
				topic: 'tools'
			},
			config,
			{ fetchFn }
		);

		expect(capturedBody.segment_id).toBe(DEFAULT_RESEND_NEWSLETTER_SEGMENT_ID);
		expect(capturedBody.topic_id).toBe(DEFAULT_RESEND_TOPIC_TOOLS_ID);
		expect(String(capturedBody.html)).toContain('{{{RESEND_UNSUBSCRIBE_URL}}}');
		expect(String(capturedBody.html)).toContain('<h3>Hello</h3>');
	});

	it('omits topic_id for all-audience issues', async () => {
		let capturedBody: Record<string, unknown> = {};
		const fetchFn = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
			capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
			return jsonResponse(200, { id: 'broadcast-2' });
		});

		await createResendBroadcast(
			{
				name: 'Whole list',
				subject: 'News',
				bodyMarkdown: 'Hi',
				topic: 'all'
			},
			config,
			{ fetchFn }
		);

		expect(capturedBody.topic_id).toBeUndefined();
	});
});
