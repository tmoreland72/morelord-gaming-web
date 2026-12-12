import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import {
	broadcastStatusLabel,
	isResendConfigured,
	listNewsletters,
	topicLabel
} from '$lib/server/newsletter';

export const load: PageServerLoad = async ({ platform }) => {
	if (!platform?.env?.DB) error(503, 'D1 database binding is unavailable.');

	const issues = await listNewsletters(platform.env.DB, { admin: true });

	return {
		issues: issues.map((issue) => ({
			...issue,
			topicLabel: topicLabel(issue.topic),
			broadcastStatus: broadcastStatusLabel(issue)
		})),
		resendConfigured: isResendConfigured(platform)
	};
};
