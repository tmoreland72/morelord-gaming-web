import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { isAdminEmail } from '$lib/server/admin';
import { getNewsletterBySlug, renderNewsletterMarkdown } from '$lib/server/newsletter';

export const load: PageServerLoad = async ({ params, platform, locals }) => {
	if (!platform?.env?.DB) error(503, 'This newsletter is temporarily unavailable.');

	const issue = await getNewsletterBySlug(platform.env.DB, params.slug);
	if (!issue) error(404, 'Newsletter issue not found.');

	const viewerIsAdmin = isAdminEmail(locals.user?.email);
	if (issue.status !== 'published' && !viewerIsAdmin) error(404, 'Newsletter issue not found.');

	return {
		issue,
		bodyHtml: renderNewsletterMarkdown(issue.bodyMarkdown),
		viewerIsAdmin
	};
};
