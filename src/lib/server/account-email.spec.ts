import { describe, expect, it } from 'vitest';
import {
	buildWelcomeEmailHtml,
	buildVerificationEmailHtml,
	firstNameOrAdventurer,
	interpolateWelcomeMarkdown,
	WELCOME_EMAIL_SUBJECT
} from './account-email';

describe('account email content', () => {
	it('interpolates the visitor first name with Adventurer fallback', () => {
		expect(firstNameOrAdventurer('Troy Moreland')).toBe('Troy');
		expect(firstNameOrAdventurer('  ')).toBe('Adventurer');
		expect(interpolateWelcomeMarkdown('Hello {{FIRST_NAME_OR_ADVENTURER}}', 'Rhea')).toContain(
			'Hello Rhea'
		);
	});

	it('builds verification email without broadcast unsubscribe tokens', () => {
		const html = buildVerificationEmailHtml(
			'https://morelordgaming.com/api/auth/verify-email?token=abc'
		);
		expect(html).toContain('Verify my email address');
		expect(html).not.toContain('{{{RESEND_UNSUBSCRIBE_URL}}}');
		expect(html).toContain('background-color:#ffffff');
	});

	it('builds welcome email with subject copy and tailored footers', () => {
		expect(WELCOME_EMAIL_SUBJECT).toContain('everything in one place');
		const optedIn = buildWelcomeEmailHtml({ firstName: 'Alden', newsletterOptIn: true });
		expect(optedIn).toContain('Hello Alden');
		expect(optedIn).toContain('morelordgaming.com/newsletter');
		expect(optedIn).not.toContain('{{{RESEND_UNSUBSCRIBE_URL}}}');
		expect(optedIn).toContain('You are subscribed to Morelord Gaming newsletter updates');

		const optedOut = buildWelcomeEmailHtml({ firstName: 'Alden', newsletterOptIn: false });
		expect(optedOut).toContain('one-time welcome email');
	});
});
