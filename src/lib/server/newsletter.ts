import { env } from '$env/dynamic/private';
import {
	NEWSLETTER_SUBSCRIBE_TOPICS,
	topicLabel,
	type NewsletterIssueTopic,
	type NewsletterSubscribeTopic
} from '$lib/newsletter-shared';
import { escapeHtml, readOptionalEnv, stripControls } from '$lib/server/page-share';

export {
	NEWSLETTER_SUBSCRIBE_TOPICS,
	type NewsletterIssueTopic,
	type NewsletterSubscribeTopic
} from '$lib/newsletter-shared';
export { topicLabel };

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

export const NEWSLETTER_EMAIL_HERO_URL = 'https://morelordgaming.com/images/newsletter-hero.png';
export const NEWSLETTER_EMAIL_HERO_ALT = 'Morelord Gaming';

const EMAIL_FONT_STACK =
	"-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const EMAIL_LINK_STYLE = 'color:#9a6700;text-decoration:underline;';
const EMAIL_BODY_TEXT_STYLE = `margin:0 0 16px;font-family:${EMAIL_FONT_STACK};font-size:16px;line-height:1.65;color:#1f2937;`;
const EMAIL_STRONG_STYLE = 'color:#111827;font-weight:700;';
const EMAIL_EM_STYLE = 'color:#374151;font-style:italic;';
const EMAIL_CODE_STYLE =
	'font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:0.92em;color:#111827;background:#f3f4f6;padding:0.1em 0.35em;border-radius:4px;';
const EMAIL_DIVIDER_STYLE = 'height:1px;background:#e5e7eb;margin:18px 0 0;';
const EMAIL_SURFACE_BG = '#ffffff';
const EMAIL_YOUTUBE_CTA_BRONZE = '#9a6700';

/** Parses a watch, youtu.be, or Shorts URL and returns the 11-character video id. */
export function extractYouTubeVideoId(url: string): string | null {
	try {
		const parsed = new URL(url.trim());
		const host = parsed.hostname.replace(/^www\./, '');
		if (host === 'youtu.be') {
			const id = parsed.pathname.replace(/^\//, '').split('/')[0];
			return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
		}
		if (host === 'youtube.com' || host === 'm.youtube.com') {
			if (parsed.pathname === '/watch') {
				const id = parsed.searchParams.get('v');
				return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
			}
			const shorts = /^\/shorts\/([a-zA-Z0-9_-]{11})/.exec(parsed.pathname);
			if (shorts) return shorts[1];
		}
	} catch {
		return null;
	}
	return null;
}

export function youTubeWatchUrl(videoId: string): string {
	return `https://www.youtube.com/watch?v=${videoId}`;
}

export type StandaloneYouTubeLink = {
	videoId: string;
	watchUrl: string;
	title?: string;
};

/** Detects content that is only a bare YouTube URL or a single markdown link to YouTube. */
export function parseStandaloneYouTubeMarkdown(content: string): StandaloneYouTubeLink | null {
	const trimmed = content.trim();
	if (!trimmed) return null;

	const markdownLink = /^\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/.exec(trimmed);
	if (markdownLink) {
		const videoId = extractYouTubeVideoId(markdownLink[2]);
		if (!videoId) return null;
		const label = markdownLink[1].trim();
		return {
			videoId,
			watchUrl: youTubeWatchUrl(videoId),
			...(label ? { title: label } : {})
		};
	}

	if (/^https?:\/\/\S+$/.test(trimmed)) {
		const videoId = extractYouTubeVideoId(trimmed);
		if (!videoId) return null;
		return { videoId, watchUrl: youTubeWatchUrl(videoId) };
	}

	return null;
}

function buildYouTubeEmailCard(link: StandaloneYouTubeLink): string {
	const thumb = `https://img.youtube.com/vi/${link.videoId}/hqdefault.jpg`;
	const heading = link.title?.trim() || 'Watch on YouTube';
	const watchUrl = escapeHtml(link.watchUrl);
	return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border:1px solid #e5e7eb;border-collapse:separate;">
	<tr>
		<td style="padding:0;line-height:0;font-size:0;background:#f3f4f6;">
			<a href="${watchUrl}" style="text-decoration:none;border:0;">
				<img src="${thumb}" width="536" alt="" style="display:block;width:100%;max-width:100%;height:auto;border:0;line-height:100%;outline:none;text-decoration:none;" />
			</a>
		</td>
	</tr>
	<tr>
		<td style="padding:14px 16px;background:#f9fafb;border-top:1px solid #e5e7eb;font-family:${EMAIL_FONT_STACK};">
			<p style="margin:0 0 8px;font-size:16px;line-height:1.4;font-weight:700;color:#111827;">${escapeHtml(heading)}</p>
			<p style="margin:0;font-size:15px;line-height:1.5;">
				<a href="${watchUrl}" style="color:${EMAIL_YOUTUBE_CTA_BRONZE};text-decoration:none;font-weight:800;font-family:${EMAIL_FONT_STACK};">&#9654; Watch on YouTube</a>
			</p>
		</td>
	</tr>
</table>`;
}

function buildYouTubeWebEmbed(link: StandaloneYouTubeLink): string {
	const embedUrl = `https://www.youtube-nocookie.com/embed/${link.videoId}`;
	const iframeTitle = escapeHtml(link.title?.trim() || 'YouTube video');
	const caption = link.title?.trim()
		? `<figcaption class="newsletter-youtube__caption">${escapeHtml(link.title.trim())}</figcaption>`
		: '';
	return `<figure class="newsletter-youtube">
	<div class="newsletter-youtube__frame">
		<iframe src="${embedUrl}" title="${iframeTitle}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
	</div>
	${caption}
</figure>`;
}

function renderYouTubeStandalone(link: StandaloneYouTubeLink, email: boolean): string {
	return email ? buildYouTubeEmailCard(link) : buildYouTubeWebEmbed(link);
}

function inlineMarkdown(text: string): string {
	return inlineMarkdownWithOptions(text, { email: false });
}

function inlineMarkdownEmail(text: string): string {
	return inlineMarkdownWithOptions(text, { email: true });
}

function inlineMarkdownWithOptions(text: string, options: { email: boolean }): string {
	const codes: string[] = [];
	const withCodes = text.replace(/`([^`]+)`/g, (_match, code: string) => {
		codes.push(escapeHtml(code));
		return `@@CODE${codes.length - 1}@@`;
	});

	let html = escapeHtml(withCodes);
	const strongOpen = options.email ? `<strong style="${EMAIL_STRONG_STYLE}">` : '<strong>';
	html = html.replace(/\*\*([^*]+)\*\*/g, `${strongOpen}$1</strong>`);
	html = html.replace(
		/(^|[\s(])\*([^*\n]+)\*/g,
		options.email ? `$1<em style="${EMAIL_EM_STYLE}">$2</em>` : '$1<em>$2</em>'
	);
	html = html.replace(
		/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
		(_match, label: string, href: string) =>
			options.email
				? `<a href="${escapeHtml(href)}" style="${EMAIL_LINK_STYLE}" rel="noreferrer noopener">${label}</a>`
				: `<a href="${escapeHtml(href)}" rel="noreferrer noopener">${label}</a>`
	);
	html = html.replace(/@@CODE(\d+)@@/g, (_match, index: string) =>
		options.email
			? `<code style="${EMAIL_CODE_STYLE}">${codes[Number(index)]}</code>`
			: `<code>${codes[Number(index)]}</code>`
	);
	return html;
}

function newsletterEmailTopicBadge(topic: NewsletterIssueTopic | null | undefined): string {
	if (!topic || topic === 'all') return 'ALL MORELORD GAMING';
	return topicLabel(topic).toUpperCase();
}

type NewsletterMarkdownRenderOptions = {
	email: boolean;
};

function renderNewsletterMarkdownBlocks(
	value: string | null | undefined,
	options: NewsletterMarkdownRenderOptions
): string {
	if (!value?.trim()) return '';

	const inline = options.email ? inlineMarkdownEmail : inlineMarkdown;
	const normalized = value.replace(/\r\n/g, '\n').trim();
	const blocks = normalized.split(/\n{2,}/);
	const parts: string[] = [];

	for (const block of blocks) {
		const lines = block.split('\n').map((line) => line.trimEnd());
		const nonEmpty = lines.filter((line) => line.trim().length > 0);
		if (nonEmpty.length === 0) continue;

		if (nonEmpty.length === 1) {
			const standaloneYoutube = parseStandaloneYouTubeMarkdown(nonEmpty[0]);
			if (standaloneYoutube) {
				parts.push(renderYouTubeStandalone(standaloneYoutube, options.email));
				continue;
			}
		}

		if (options.email && nonEmpty.every((line) => /^>\s?/.test(line))) {
			parts.push(
				`<blockquote style="margin:0 0 18px;padding:14px 16px;border-left:3px solid #b45309;background:#f9fafb;border-radius:0 8px 8px 0;color:#374151;font-family:${EMAIL_FONT_STACK};font-size:15px;line-height:1.65;">${nonEmpty
					.map((line) => inline(line.replace(/^>\s?/, '')))
					.join('<br />')}</blockquote>`
			);
			continue;
		}

		const heading = nonEmpty[0].match(/^(#{1,3})\s+(.+)$/);
		if (heading && nonEmpty.length === 1) {
			const level = heading[1].length;
			if (options.email) {
				if (level === 1) {
					parts.push(
						`<h2 style="margin:28px 0 12px;padding:0 0 10px;border-bottom:1px solid #e5e7eb;font-family:${EMAIL_FONT_STACK};font-size:24px;line-height:1.35;font-weight:800;color:#111827;">${inline(heading[2])}</h2>`
					);
				} else if (level === 2) {
					parts.push(
						`<h3 style="margin:24px 0 10px;font-family:${EMAIL_FONT_STACK};font-size:20px;line-height:1.4;font-weight:800;color:#111827;">${inline(heading[2])}</h3>`
					);
				} else {
					parts.push(
						`<h4 style="margin:20px 0 8px;font-family:${EMAIL_FONT_STACK};font-size:17px;line-height:1.45;font-weight:700;color:#111827;">${inline(heading[2])}</h4>`
					);
				}
			} else {
				const tag = level === 1 ? 'h2' : level === 2 ? 'h3' : 'h4';
				parts.push(`<${tag}>${inline(heading[2])}</${tag}>`);
			}
			continue;
		}

		if (nonEmpty.every((line) => /^[-*]\s+/.test(line))) {
			const itemBodies = nonEmpty.map((line) => line.replace(/^[-*]\s+/, ''));
			const itemParts = itemBodies.map((body) => {
				const yt = parseStandaloneYouTubeMarkdown(body);
				if (yt) return renderYouTubeStandalone(yt, options.email);
				const liInner = inline(body);
				return options.email
					? `<li style="margin:0 0 10px;color:#1f2937;">${liInner}</li>`
					: `<li>${liInner}</li>`;
			});
			if (itemBodies.every((body) => parseStandaloneYouTubeMarkdown(body))) {
				parts.push(itemParts.join('\n'));
			} else {
				parts.push(
					options.email
						? `<ul style="margin:0 0 16px;padding:0 0 0 22px;font-family:${EMAIL_FONT_STACK};font-size:16px;line-height:1.65;color:#1f2937;">${itemParts.join('')}</ul>`
						: `<ul>${itemParts.join('')}</ul>`
				);
			}
			continue;
		}

		if (nonEmpty.every((line) => /^\d+\.\s+/.test(line))) {
			const itemBodies = nonEmpty.map((line) => line.replace(/^\d+\.\s+/, ''));
			const itemParts = itemBodies.map((body) => {
				const yt = parseStandaloneYouTubeMarkdown(body);
				if (yt) return renderYouTubeStandalone(yt, options.email);
				const liInner = inline(body);
				return options.email
					? `<li style="margin:0 0 10px;color:#1f2937;">${liInner}</li>`
					: `<li>${liInner}</li>`;
			});
			if (itemBodies.every((body) => parseStandaloneYouTubeMarkdown(body))) {
				parts.push(itemParts.join('\n'));
			} else {
				parts.push(
					options.email
						? `<ol style="margin:0 0 16px;padding:0 0 0 24px;font-family:${EMAIL_FONT_STACK};font-size:16px;line-height:1.65;color:#1f2937;">${itemParts.join('')}</ol>`
						: `<ol>${itemParts.join('')}</ol>`
				);
			}
			continue;
		}

		if (
			options.email &&
			nonEmpty.length === 1 &&
			/^(-{3,}|\*{3,}|_{3,})$/.test(nonEmpty[0].trim())
		) {
			parts.push('<hr style="border:0;border-top:1px solid #e5e7eb;margin:28px 0;" />');
			continue;
		}

		parts.push(
			options.email
				? `<p style="${EMAIL_BODY_TEXT_STYLE}">${inline(nonEmpty.join(' '))}</p>`
				: `<p>${inline(nonEmpty.join(' '))}</p>`
		);
	}

	return parts.join('\n');
}

/** Safe Markdown subset for newsletter bodies (web + email). Raw HTML in source is escaped. */
export function renderNewsletterMarkdown(value: string | null | undefined): string {
	return renderNewsletterMarkdownBlocks(value, { email: false });
}

/** Markdown subset with Gmail-safe inline styles for email bodies. */
export function renderNewsletterEmailMarkdown(value: string | null | undefined): string {
	return renderNewsletterMarkdownBlocks(value, { email: true });
}

export type NewsletterEmailWrapOptions = {
	previewText?: string | null;
	issueTitle?: string | null;
	topic?: NewsletterIssueTopic | null;
	/** Replaces the broadcast unsubscribe footer (transactional account emails). */
	transactionalFooterHtml?: string | null;
};

export function buildNewsletterEmailHtml(input: {
	bodyMarkdown: string;
	previewText?: string | null;
	issueTitle?: string | null;
	topic?: NewsletterIssueTopic | null;
	transactionalFooterHtml?: string | null;
}): string {
	const bodyHtml = renderNewsletterEmailMarkdown(input.bodyMarkdown);
	return wrapNewsletterEmailHtml(bodyHtml, {
		previewText: input.previewText,
		issueTitle: input.issueTitle,
		topic: input.topic,
		transactionalFooterHtml: input.transactionalFooterHtml
	});
}

export function wrapNewsletterEmailHtml(
	bodyHtml: string,
	options: NewsletterEmailWrapOptions = {}
): string {
	const preview = options.previewText?.trim()
		? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(options.previewText.trim())}</div>`
		: '';

	const issueTitle = options.issueTitle?.trim();
	const topicBadge = newsletterEmailTopicBadge(options.topic);
	const topicBadgeStyle = `display:inline-block;padding:6px 12px;border-radius:999px;background:#fef3c7;border:1px solid #d97706;color:#92400e;font-family:${EMAIL_FONT_STACK};font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;`;
	const footerLinkStyle =
		'color:#9a6700;text-decoration:none;font-family:' + EMAIL_FONT_STACK + ';font-size:13px;';
	const footerMutedStyle = `margin:0;font-family:${EMAIL_FONT_STACK};font-size:13px;line-height:1.6;color:#6b7280;`;

	const headerBlock = issueTitle
		? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0;">
			<tr>
				<td style="padding:0 0 20px;background-color:${EMAIL_SURFACE_BG};">
					<span style="${topicBadgeStyle}">${escapeHtml(topicBadge)}</span>
					<h1 style="margin:14px 0 0;font-family:${EMAIL_FONT_STACK};font-size:28px;line-height:1.25;font-weight:800;color:#111827;">${escapeHtml(issueTitle)}</h1>
					<div style="${EMAIL_DIVIDER_STYLE}"></div>
				</td>
			</tr>
		</table>`
		: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0;">
			<tr>
				<td style="padding:12px 0 20px;background-color:${EMAIL_SURFACE_BG};">
					<span style="${topicBadgeStyle}">${escapeHtml(topicBadge)}</span>
					<div style="${EMAIL_DIVIDER_STYLE}"></div>
				</td>
			</tr>
		</table>`;

	const footerLinks = [
		{ label: 'Website', href: 'https://morelordgaming.com/' },
		{ label: 'Tools', href: 'https://morelordgaming.com/tools' },
		{ label: 'Adventures', href: 'https://morelordgaming.com/adventures' },
		{ label: 'Discord', href: 'https://discord.gg/B5YKQf579E' },
		{ label: 'YouTube', href: 'https://www.youtube.com/@MorelordGaming' }
	]
		.map(
			(link, index) =>
				`<a href="${link.href}" style="${footerLinkStyle}">${link.label}</a>${index < 4 ? '<span style="color:#e5e7eb;padding:0 8px;">|</span>' : ''}`
		)
		.join('');

	const transactionalFooter = options.transactionalFooterHtml?.trim();
	const subscriptionFooter = transactionalFooter
		? transactionalFooter
		: `<p style="${footerMutedStyle}text-align:center;">You are receiving this because you subscribed to Morelord Gaming newsletter updates.</p>
						<p style="${footerMutedStyle}margin:10px 0 0;text-align:center;"><a href="{{{RESEND_UNSUBSCRIBE_URL}}}" style="${EMAIL_LINK_STYLE}">Manage preferences or unsubscribe</a></p>`;

	return `${preview}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0;padding:0;background-color:${EMAIL_SURFACE_BG};width:100%;">
	<tr>
		<td align="center" style="padding:0;background-color:${EMAIL_SURFACE_BG};">
			<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background-color:${EMAIL_SURFACE_BG};border-collapse:collapse;">
				<tr>
					<td style="padding:0;line-height:0;font-size:0;background-color:${EMAIL_SURFACE_BG};">
						<img src="${NEWSLETTER_EMAIL_HERO_URL}" width="600" alt="${NEWSLETTER_EMAIL_HERO_ALT}" style="display:block;width:100%;max-width:600px;height:auto;border:0;line-height:100%;outline:none;text-decoration:none;border-radius:6px;" />
					</td>
				</tr>
				<tr>
					<td style="padding:24px 0 20px;background-color:${EMAIL_SURFACE_BG};">
						${headerBlock}
						<div style="color:#1f2937;">${bodyHtml}</div>
					</td>
				</tr>
				<tr>
					<td style="padding:20px 0 8px;background-color:${EMAIL_SURFACE_BG};">
						<div style="height:1px;background:#e5e7eb;margin:0 0 18px;"></div>
						<p style="margin:0 0 12px;text-align:center;">${footerLinks}</p>
						${subscriptionFooter}
					</td>
				</tr>
			</table>
		</td>
	</tr>
</table>`;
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
		issueTitle?: string | null;
		topic?: NewsletterIssueTopic | null;
	},
	config: ResendConfig,
	options: { fetchFn?: FetchFn } = {}
): Promise<string> {
	const html = buildNewsletterEmailHtml({
		bodyMarkdown: input.bodyMarkdown,
		previewText: input.previewText,
		issueTitle: input.issueTitle ?? input.subject,
		topic: input.topic
	});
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
	const html = buildNewsletterEmailHtml({
		bodyMarkdown: input.bodyMarkdown,
		previewText: input.previewText,
		issueTitle: input.name,
		topic: input.topic
	});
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
