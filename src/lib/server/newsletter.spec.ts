import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	DEFAULT_RESEND_FROM_EMAIL,
	DEFAULT_RESEND_NEWSLETTER_SEGMENT_ID,
	DEFAULT_RESEND_TOPIC_ADVENTURES_ID,
	DEFAULT_RESEND_TOPIC_SHOP_ID,
	DEFAULT_RESEND_TOPIC_TOOLS_ID,
	ResendApiError,
	NEWSLETTER_EMAIL_HERO_URL,
	buildNewsletterEmailHtml,
	buildTopicSubscriptions,
	createResendBroadcast,
	parseNewsletterSubscribeBody,
	renderNewsletterEmailMarkdown,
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

describe('renderNewsletterEmailMarkdown', () => {
	it('inlines typography on body elements for Gmail', () => {
		const html = renderNewsletterEmailMarkdown(
			`## Section\n\nHello **world** and [Docs](https://example.com).\n\n- first\n- second`
		);
		expect(html).toContain('<h3 style=');
		expect(html).toContain('color:#111827');
		expect(html).toContain('<p style=');
		expect(html).toContain('line-height:1.65');
		expect(html).toContain('color:#1f2937');
		expect(html).toContain('<ul style=');
		expect(html).toContain('<li style=');
		expect(html).toContain('style="color:#9a6700;text-decoration:underline;"');
		expect(html).toContain('<strong style=');
	});
});

describe('wrapNewsletterEmailHtml', () => {
	it('includes hero image, topic badge, issue title, site footer links, and Resend preferences link', () => {
		const html = wrapNewsletterEmailHtml(
			'<p style="margin:0 0 16px;font-size:16px;color:#1f2937;">Hi</p>',
			{
				issueTitle: 'March Tools Update',
				topic: 'tools'
			}
		);

		expect(html).toContain('{{{RESEND_UNSUBSCRIBE_URL}}}');
		expect(html).toContain('Manage preferences or unsubscribe');
		expect(html).not.toContain('Manage your subscription');
		expect(html).not.toContain('>Unsubscribe</a>');
		expect(html).not.toContain('href="https://morelordgaming.com/newsletter"');
		expect(html).toContain(`<img src="${NEWSLETTER_EMAIL_HERO_URL}"`);
		expect(html).not.toMatch(/<img[^>]+\.svg/i);
		expect(html).toContain('alt="Morelord Gaming"');
		expect(html).toContain('MORELORD TOOLS');
		expect(html).toContain('March Tools Update');
		expect(html).toContain('<table role="presentation"');
		expect(html).toContain('background-color:#ffffff');
		expect(html).not.toContain('background-color:#0e0b09');
		expect(html).not.toContain('background-color:#1b1511');
		expect(html).not.toContain('border:1px solid #e4e4e7');
		expect(html).not.toContain('border:1px solid #3b2e22');
		expect(html).toContain('background:#fef3c7');
		expect(html).toContain('color:#111827');
		expect(html).toContain('background:#e5e7eb');
		expect(html).toContain('https://morelordgaming.com/tools');
		expect(html).toContain('https://www.youtube.com/@MorelordGaming');
	});

	it('styles footer and body links in warm bronze on white', () => {
		const html = buildNewsletterEmailHtml({
			bodyMarkdown: 'Read [the docs](https://morelordgaming.com/docs).',
			issueTitle: 'Issue',
			topic: 'adventures'
		});
		expect(html).toContain('style="color:#9a6700;text-decoration:underline;"');
		expect(html).not.toMatch(/<a href="https:\/\/morelordgaming.com\/docs"(?! style=)/);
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

		const result = await subscribeToNewsletter(
			{ email: 'reader@example.com', topics: ['adventures'] },
			config,
			{
				fetchFn
			}
		);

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
		const html = String(capturedBody.html);
		expect(html).toContain('{{{RESEND_UNSUBSCRIBE_URL}}}');
		expect(html).toContain(NEWSLETTER_EMAIL_HERO_URL);
		expect(html).toContain('MORELORD TOOLS');
		expect(html).toContain('March Tools update');
		expect(html).toContain('<h3 style=');
		expect(html).toContain('color:#9a6700;text-decoration:underline;');
		expect(html).toContain('background-color:#ffffff');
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
