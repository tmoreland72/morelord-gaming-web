import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	listNewsletterSubscribers,
	summarizeNewsletterSubscribers,
	syncNewsletterSubscribersFromResend
} from '$lib/server/newsletter-subscribers';
import { getResendConfig, isResendConfigured, topicLabel } from '$lib/server/newsletter';

export const load: PageServerLoad = async ({ platform }) => {
	if (!platform?.env?.DB) error(503, 'D1 database binding is unavailable.');

	const [subscribers, summary] = await Promise.all([
		listNewsletterSubscribers(platform.env.DB),
		summarizeNewsletterSubscribers(platform.env.DB)
	]);

	const lastSyncedAt = subscribers.reduce<number | null>((latest, row) => {
		if (row.lastSyncedAt == null) return latest;
		if (latest == null || row.lastSyncedAt > latest) return row.lastSyncedAt;
		return latest;
	}, null);

	return {
		subscribers: subscribers.map((row) => ({
			...row,
			topicLabels: {
				adventures: topicLabel('adventures'),
				tools: topicLabel('tools'),
				shop: topicLabel('shop')
			}
		})),
		summary,
		lastSyncedAt,
		resendConfigured: isResendConfigured(platform)
	};
};

export const actions: Actions = {
	sync: async ({ platform }) => {
		if (!platform?.env?.DB) error(503, 'D1 database binding is unavailable.');
		const config = getResendConfig(platform);
		if (!config) {
			return fail(503, {
				syncError: 'Resend is not configured. Add RESEND_API_KEY to sync subscribers.'
			});
		}

		try {
			const result = await syncNewsletterSubscribersFromResend(platform.env.DB, config);
			return {
				syncSuccess: `Synced ${result.synced} subscriber${result.synced === 1 ? '' : 's'} from Resend.`
			};
		} catch (cause) {
			const message =
				cause instanceof Error && cause.message
					? cause.message
					: 'Could not sync subscribers from Resend.';
			return fail(502, { syncError: message });
		}
	}
};