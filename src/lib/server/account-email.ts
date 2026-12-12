import { NEWSLETTER_SUBSCRIBE_TOPICS } from '$lib/newsletter-shared';
import {
	buildNewsletterEmailHtml,
	getResendConfig,
	renderNewsletterEmailMarkdown,
	resendRequest,
	wrapNewsletterEmailHtml,
	type FetchFn,
	type ResendConfig
} from '$lib/server/newsletter';

export const ACCOUNT_TRANSACTIONAL_FROM = 'Chuck the Goblin King <chuck@morelordgaming.com>';

export const WELCOME_EMAIL_SUBJECT = "Welcome to Morelord Gaming — here's everything in one place";

export const WELCOME_EMAIL_PREVIEW =
	'Online D&D campaigns, Foundry VTT modules for D&D 2024, our shop, and the community — all the links you need.';

const VERIFICATION_SUBJECT = 'Verify your Morelord Gaming email';
const VERIFICATION_PREVIEW =
	'Confirm your email address to finish creating your Morelord Gaming account.';

export const WELCOME_EMAIL_BODY_MARKDOWN = `## Welcome to the Table

Hello {{FIRST_NAME_OR_ADVENTURER}},

Welcome to Morelord Gaming! Thanks for signing up. Troy here, along with Chuck the Goblin King, who runs the mailbag.

Morelord Gaming is where we bring together professionally run online D&D campaigns and practical Foundry VTT tools for D&D 2024, all shaped by years of running real games every week. Here's a quick tour of everything we offer, so you know where to find it.

## Everything We Offer

### Morelord Tools — Foundry VTT Modules for D&D 2024

Practical Foundry modules built from real campaign needs. Every module except Downtime has a useful free edition, and only GMs need a membership: one membership covers all modules and unlimited worlds.

- **[Morelord Core](https://morelordgaming.com/tools/morelord-core):** Connects Foundry to your Morelord Gaming account and manages membership access. Install this one first.
- **[Morelord Game Master](https://morelordgaming.com/tools/morelord-game-master):** Your in-game Dungeon Master Screen for roll requests, party rewards, sound, macros, and rules lookups.
- **[Morelord Encounters](https://morelordgaming.com/tools/morelord-encounters):** Build encounters from your available monsters, pick a difficulty, and drag them into your scene.
- **[Morelord Marketplace](https://morelordgaming.com/tools/morelord-marketplace):** Shopping, buying, selling, and item transfers between characters, right inside Foundry.
- **[Morelord Craftworks](https://morelordgaming.com/tools/morelord-craftworks):** Harvesting, recipes, and inventory-backed crafting projects.
- **[Morelord Journeys](https://morelordgaming.com/tools/morelord-journeys):** Overland travel from departure to camp: routes, expedition roles, supplies, and travel days.
- **[Morelord Downtime](https://morelordgaming.com/tools/morelord-downtime):** Meaningful projects between adventures (requires Premium or Champion).
- **[Morelord Character Export](https://morelordgaming.com/tools/morelord-character-export):** Lets players see their characters between sessions through My Characters on our website.

Browse the full suite at [morelordgaming.com/tools](https://morelordgaming.com/tools), compare free, Premium, and Champion features on the [Memberships page](https://morelordgaming.com/pricing), and find setup guides in the [Docs](https://morelordgaming.com/docs). Release notes live on [Product Updates](https://morelordgaming.com/releases).

### Morelord Adventures — Professional Online D&D

Troy is a Top GM on StartPlaying.games who has been playing D&D since 1982. The games are relaxed, welcoming, and story-driven, with tactical combat where your choices matter and polished Foundry presentation with animated maps, lighting, and sound. New players are very welcome; no experience required.

- **[Morelord Adventures](https://morelordgaming.com/adventures):** Learn about the table, the GM, and what players say.
- **[View games on StartPlaying](https://startplaying.games/gm/morelord-gaming):** See current campaign listings and open seats, or request a private booking.
- **[Adventures Wiki](https://www.legendkeeper.com/p/cmlpeiny512li0tondbni26j5):** Campaign sites for our ongoing games, including Lost Mine of Phandelver, Dungeons of Drakkenheim, and Rise of the Drow.

### Morelord Shop

Gear and goodies for your table and your collection.

- **[Morelord Gaming on Etsy](https://www.etsy.com/shop/MorelordGaming):** Browse the shop.

### Join the Community & Watch Tutorials

Campaign players and Foundry users share one community. Come say hi, ask for help, or suggest a feature; you don't need a membership to join in.

- **[Discord](https://discord.gg/B5YKQf579E):** Community chat, support channels, and announcements.
- **[YouTube (@MorelordGaming)](https://www.youtube.com/@MorelordGaming):** Module walkthroughs, demos, and Shorts.
- **[Facebook](https://www.facebook.com/profile.php?id=61595274225719):** Follow along for news.
- **[morelordgaming.com](https://morelordgaming.com):** Home base for everything above.

## What to Expect From Us

We only email when there's something worth sharing. Our newsletter covers three topics:

- **Morelord Adventures:** Campaign openings, new tables, and adventure news.
- **Morelord Tools:** Foundry module releases, updates, and what's coming next.
- **Morelord Shop:** New items and shop news.

You can catch up on past issues anytime in the [newsletter archive](https://morelordgaming.com/newsletter).

Got a question? Just reply to this email, or drop into [Discord](https://discord.gg/B5YKQf579E).

See you at the table,

— Troy & Chuck the Goblin King, Morelord Gaming

[Website](https://morelordgaming.com) · [Tools](https://morelordgaming.com/tools) · [Adventures](https://morelordgaming.com/adventures) · [Discord](https://discord.gg/B5YKQf579E) · [YouTube](https://www.youtube.com/@MorelordGaming)`;

const EMAIL_LINK_STYLE = 'color:#9a6700;text-decoration:underline;';
const EMAIL_FONT_STACK =
	"-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const FOOTER_MUTED = `margin:0;font-family:${EMAIL_FONT_STACK};font-size:13px;line-height:1.6;color:#6b7280;text-align:center;`;

export function firstNameOrAdventurer(name: string | null | undefined): string {
	const trimmed = name?.trim() ?? '';
	const match = trimmed.match(/^[\p{L}][\p{L}'-]*/u);
	return match?.[0] || 'Adventurer';
}

export function interpolateWelcomeMarkdown(
	markdown: string,
	firstNameOrAdventurerValue: string
): string {
	return markdown.replaceAll('{{FIRST_NAME_OR_ADVENTURER}}', firstNameOrAdventurerValue);
}

export function welcomeEmailFooterHtml(newsletterOptIn: boolean): string {
	if (newsletterOptIn) {
		return `<p style="${FOOTER_MUTED}">You are subscribed to Morelord Gaming newsletter updates. Manage your lists anytime at <a href="https://morelordgaming.com/newsletter" style="${EMAIL_LINK_STYLE}">morelordgaming.com/newsletter</a>.</p>`;
	}
	return `<p style="${FOOTER_MUTED}">This is a one-time welcome email for your new Morelord Gaming account. You can subscribe to our newsletter anytime at <a href="https://morelordgaming.com/newsletter" style="${EMAIL_LINK_STYLE}">morelordgaming.com/newsletter</a>.</p>`;
}

export function buildVerificationEmailHtml(verificationUrl: string): string {
	const bodyMarkdown = `## Verify your email

Thanks for signing up for Morelord Gaming. Confirm your email address to activate your account and get access to Tools, your account dashboard, and more.

[Verify my email address](${verificationUrl})

This link expires in one hour. If you did not create a Morelord Gaming account, you can ignore this email.`;

	return buildNewsletterEmailHtml({
		bodyMarkdown,
		previewText: VERIFICATION_PREVIEW,
		issueTitle: 'Verify your email',
		topic: 'all',
		transactionalFooterHtml: `<p style="${FOOTER_MUTED}">You received this because someone created a Morelord Gaming account with this email address.</p>`
	});
}

export function buildWelcomeEmailHtml(input: {
	firstName: string;
	newsletterOptIn: boolean;
}): string {
	const markdown = interpolateWelcomeMarkdown(WELCOME_EMAIL_BODY_MARKDOWN, input.firstName);
	const bodyHtml = renderNewsletterEmailMarkdown(markdown);
	return wrapNewsletterEmailHtml(bodyHtml, {
		previewText: WELCOME_EMAIL_PREVIEW,
		issueTitle: 'Welcome to Morelord Gaming',
		topic: 'all',
		transactionalFooterHtml: welcomeEmailFooterHtml(input.newsletterOptIn)
	});
}

export async function sendTransactionalEmail(
	input: { to: string; subject: string; html: string },
	config: ResendConfig,
	options: { fetchFn?: FetchFn; from?: string } = {}
): Promise<string> {
	const payload = await resendRequest<{ id: string }>(config, '/emails', {
		method: 'POST',
		body: JSON.stringify({
			from: options.from ?? ACCOUNT_TRANSACTIONAL_FROM,
			to: [input.to],
			subject: input.subject,
			html: input.html
		}),
		fetchFn: options.fetchFn
	});
	return payload.id;
}

export async function sendAccountVerificationEmail(
	input: { to: string; verificationUrl: string },
	platform: App.Platform | undefined,
	options: { fetchFn?: FetchFn } = {}
): Promise<void> {
	const config = getResendConfig(platform);
	if (!config) {
		console.error('Account verification email skipped: Resend is not configured.');
		return;
	}
	const html = buildVerificationEmailHtml(input.verificationUrl);
	await sendTransactionalEmail(
		{ to: input.to, subject: VERIFICATION_SUBJECT, html },
		config,
		options
	);
}

export async function sendAccountWelcomeEmail(
	input: { to: string; firstName: string; newsletterOptIn: boolean },
	platform: App.Platform | undefined,
	options: { fetchFn?: FetchFn } = {}
): Promise<void> {
	const config = getResendConfig(platform);
	if (!config) {
		console.error('Welcome email skipped: Resend is not configured.');
		return;
	}
	const html = buildWelcomeEmailHtml({
		firstName: input.firstName,
		newsletterOptIn: input.newsletterOptIn
	});
	await sendTransactionalEmail(
		{ to: input.to, subject: WELCOME_EMAIL_SUBJECT, html },
		config,
		options
	);
}

export function allNewsletterSubscribeTopics(): typeof NEWSLETTER_SUBSCRIBE_TOPICS {
	return NEWSLETTER_SUBSCRIBE_TOPICS;
}
