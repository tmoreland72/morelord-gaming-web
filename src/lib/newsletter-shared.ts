export const NEWSLETTER_SUBSCRIBE_TOPICS = ['adventures', 'tools', 'shop'] as const;
export type NewsletterSubscribeTopic = (typeof NEWSLETTER_SUBSCRIBE_TOPICS)[number];
export type NewsletterIssueTopic = NewsletterSubscribeTopic | 'all';

export function topicLabel(topic: NewsletterIssueTopic): string {
	switch (topic) {
		case 'adventures':
			return 'Morelord Adventures';
		case 'tools':
			return 'Morelord Tools';
		case 'shop':
			return 'Morelord Shop';
		case 'all':
			return 'All Morelord Gaming';
	}
}
