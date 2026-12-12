import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { listNewsletters, type NewsletterIssueTopic } from '$lib/server/newsletter';

export const load: PageServerLoad = async ({ platform, url }) => {
	if (!platform?.env?.DB) error(503, 'Newsletter archive is temporarily unavailable.');

	const topicParam = url.searchParams.get('topic');
	const topicFilter =
		topicParam === 'adventures' || topicParam === 'tools' || topicParam === 'shop'
			? (topicParam as NewsletterIssueTopic)
			: null;

	const issues = await listNewsletters(platform.env.DB, {
		topic: topicFilter ?? undefined
	});

	return { issues, topicFilter };
};
