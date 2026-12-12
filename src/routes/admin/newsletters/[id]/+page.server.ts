import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { isAdminEmail } from '$lib/server/admin';
import {
	createResendBroadcast,
	getNewsletterById,
	getResendConfig,
	insertNewsletter,
	isNewsletterSlugTaken,
	isResendConfigured,
	renderNewsletterMarkdown,
	sendResendBroadcast,
	sendTestNewsletterEmail,
	setNewsletterBroadcastId,
	setNewsletterBroadcastSent,
	setNewsletterPublished,
	slugifyNewsletterTitle,
	updateNewsletter,
	type NewsletterIssueTopic,
	type NewsletterWriteInput
} from '$lib/server/newsletter';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TOPICS: NewsletterIssueTopic[] = ['adventures', 'tools', 'shop', 'all'];

function value(formData: FormData, key: string): string {
	return String(formData.get(key) ?? '').trim();
}

function requireAdmin(locals: App.Locals): void {
	if (!locals.user) redirect(303, '/login?returnTo=/admin/newsletters');
	if (!isAdminEmail(locals.user.email)) error(403, 'Administrator access required.');
}

function parseIssueForm(formData: FormData): NewsletterWriteInput | { error: string } {
	const title = value(formData, 'title');
	let slug = value(formData, 'slug').toLowerCase();
	const subject = value(formData, 'subject');
	const previewText = value(formData, 'previewText');
	const topic = value(formData, 'topic') as NewsletterIssueTopic;
	const bodyMarkdown = String(formData.get('bodyMarkdown') ?? '');
	const status = value(formData, 'status') as 'draft' | 'published';

	if (!slug && title) slug = slugifyNewsletterTitle(title);
	if (title.length < 3 || title.length > 180) return { error: 'Title must be 3–180 characters.' };
	if (!SLUG_PATTERN.test(slug)) return { error: 'Use a lowercase, hyphenated slug.' };
	if (subject.length < 3 || subject.length > 200)
		return { error: 'Subject must be 3–200 characters.' };
	if (previewText.length > 240) return { error: 'Preview text must be 240 characters or fewer.' };
	if (!TOPICS.includes(topic)) return { error: 'Select a valid topic.' };
	if (bodyMarkdown.trim().length < 10) return { error: 'Body must be at least 10 characters.' };
	if (!['draft', 'published'].includes(status)) return { error: 'Select a valid status.' };

	return {
		title,
		slug,
		subject,
		previewText: previewText || null,
		topic,
		bodyMarkdown,
		status
	};
}

export const load: PageServerLoad = async ({ locals, platform, params }) => {
	requireAdmin(locals);
	if (!platform?.env?.DB) error(503, 'D1 database binding is unavailable.');

	if (params.id === 'new') {
		return {
			isNew: true,
			issue: null,
			resendConfigured: isResendConfigured(platform),
			previewHtml: ''
		};
	}

	const issue = await getNewsletterById(platform.env.DB, params.id);
	if (!issue) error(404, 'Newsletter issue not found.');

	return {
		isNew: false,
		issue,
		resendConfigured: isResendConfigured(platform),
		previewHtml: renderNewsletterMarkdown(issue.bodyMarkdown)
	};
};

export const actions: Actions = {
	save: async ({ request, locals, platform, params }) => {
		requireAdmin(locals);
		if (!platform?.env?.DB) return fail(503, { formError: 'D1 database binding is unavailable.' });

		const formData = await request.formData();
		const parsed = parseIssueForm(formData);
		if ('error' in parsed) return fail(400, { formError: parsed.error });

		const existing =
			params.id === 'new' ? null : await getNewsletterById(platform.env.DB, params.id);
		if (params.id !== 'new' && !existing)
			return fail(404, { formError: 'Newsletter issue not found.' });

		if (await isNewsletterSlugTaken(platform.env.DB, parsed.slug, existing?.id)) {
			return fail(409, { formError: 'That slug is already in use.' });
		}

		if (existing) {
			await updateNewsletter(platform.env.DB, existing.id, parsed, existing);
			return { saved: true, previewHtml: renderNewsletterMarkdown(parsed.bodyMarkdown) };
		}

		const id = await insertNewsletter(platform.env.DB, parsed);
		redirect(303, `/admin/newsletters/${id}?saved=1`);
	},

	preview: async ({ request, locals }) => {
		requireAdmin(locals);
		const formData = await request.formData();
		const bodyMarkdown = String(formData.get('bodyMarkdown') ?? '');
		return { previewHtml: renderNewsletterMarkdown(bodyMarkdown) };
	},

	publish: async ({ locals, platform, params }) => {
		requireAdmin(locals);
		if (!platform?.env?.DB) return fail(503, { formError: 'D1 database binding is unavailable.' });
		const issue = await getNewsletterById(platform.env.DB, params.id);
		if (!issue) return fail(404, { formError: 'Newsletter issue not found.' });
		await setNewsletterPublished(platform.env.DB, issue.id, true);
		return { published: true };
	},

	unpublish: async ({ locals, platform, params }) => {
		requireAdmin(locals);
		if (!platform?.env?.DB) return fail(503, { formError: 'D1 database binding is unavailable.' });
		const issue = await getNewsletterById(platform.env.DB, params.id);
		if (!issue) return fail(404, { formError: 'Newsletter issue not found.' });
		await setNewsletterPublished(platform.env.DB, issue.id, false);
		return { unpublished: true };
	},

	sendTest: async ({ request, locals, platform, params }) => {
		requireAdmin(locals);
		if (!platform?.env?.DB) return fail(503, { formError: 'D1 database binding is unavailable.' });
		const config = getResendConfig(platform);
		if (!config) return fail(503, { formError: 'Resend is not configured.' });

		const issue = await getNewsletterById(platform.env.DB, params.id);
		if (!issue) return fail(404, { formError: 'Newsletter issue not found.' });

		const formData = await request.formData();
		const to = value(formData, 'testEmail').toLowerCase();
		if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
			return fail(400, { formError: 'Enter a valid test email address.' });
		}

		try {
			await sendTestNewsletterEmail(
				{
					to,
					subject: issue.subject,
					previewText: issue.previewText,
					bodyMarkdown: issue.bodyMarkdown,
					issueTitle: issue.title,
					topic: issue.topic
				},
				config
			);
		} catch (error) {
			const message = error instanceof Error ? error.message : 'Test email failed.';
			return fail(502, { formError: message });
		}

		return { testSent: true };
	},

	createBroadcast: async ({ locals, platform, params }) => {
		requireAdmin(locals);
		if (!platform?.env?.DB) return fail(503, { formError: 'D1 database binding is unavailable.' });
		const config = getResendConfig(platform);
		if (!config) return fail(503, { formError: 'Resend is not configured.' });

		const issue = await getNewsletterById(platform.env.DB, params.id);
		if (!issue) return fail(404, { formError: 'Newsletter issue not found.' });
		if (issue.resendBroadcastId) {
			return fail(409, { formError: 'A Resend broadcast draft already exists for this issue.' });
		}

		try {
			const broadcastId = await createResendBroadcast(
				{
					name: issue.title,
					subject: issue.subject,
					previewText: issue.previewText,
					bodyMarkdown: issue.bodyMarkdown,
					topic: issue.topic
				},
				config
			);
			await setNewsletterBroadcastId(platform.env.DB, issue.id, broadcastId);
		} catch (error) {
			const message = error instanceof Error ? error.message : 'Broadcast creation failed.';
			return fail(502, { formError: message });
		}

		return { broadcastCreated: true };
	},

	sendBroadcast: async ({ locals, platform, params }) => {
		requireAdmin(locals);
		if (!platform?.env?.DB) return fail(503, { formError: 'D1 database binding is unavailable.' });
		const config = getResendConfig(platform);
		if (!config) return fail(503, { formError: 'Resend is not configured.' });

		const issue = await getNewsletterById(platform.env.DB, params.id);
		if (!issue) return fail(404, { formError: 'Newsletter issue not found.' });
		if (!issue.resendBroadcastId) {
			return fail(400, { formError: 'Create a Resend broadcast draft first.' });
		}
		if (issue.broadcastSentAt) {
			return fail(409, { formError: 'This broadcast was already sent.' });
		}

		try {
			await sendResendBroadcast(issue.resendBroadcastId, config);
			await setNewsletterBroadcastSent(platform.env.DB, issue.id);
		} catch (error) {
			const message = error instanceof Error ? error.message : 'Broadcast send failed.';
			return fail(502, { formError: message });
		}

		return { broadcastSent: true };
	}
};
