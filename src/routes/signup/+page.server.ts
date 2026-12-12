import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { configuredAuthProviders } from '$lib/server/auth';
import { clientAddressKey } from '$lib/server/http';
import { consumeRateLimit } from '$lib/server/rate-limit';
import { absoluteCallbackURL, safeReturnTo } from '$lib/server/return-to';
import type { Actions, PageServerLoad } from './$types';

const SIGNUP_RATE_LIMIT = 8;
const SIGNUP_RATE_WINDOW_MS = 60 * 60 * 1000;

export const load: PageServerLoad = ({ locals, url }) => {
	const returnTo = safeReturnTo(url.searchParams.get('returnTo'));
	if (locals.user) redirect(302, returnTo);
	const status = url.searchParams.get('status');
	return {
		providers: configuredAuthProviders(),
		returnTo,
		checkEmail: status === 'check-email'
	};
};

export const actions: Actions = {
	signUpEmail: async (event) => {
		const db = event.platform?.env.DB;
		if (!db) return fail(503, { message: 'Sign-up is temporarily unavailable.' });

		const formData = await event.request.formData();
		const name = formData.get('name')?.toString().trim() ?? '';
		const email = formData.get('email')?.toString().trim().toLowerCase() ?? '';
		const password = formData.get('password')?.toString() ?? '';
		const returnTo = safeReturnTo(formData.get('returnTo')?.toString() ?? null);
		const newsletterOptIn = formData.get('newsletterOptIn') === 'on';

		if (!name || name.length > 120) {
			return fail(400, { message: 'Enter your name to create an account.' });
		}
		if (!email || email.length > 254) {
			return fail(400, { message: 'Enter a valid email address.' });
		}
		if (password.length < 8) {
			return fail(400, { message: 'Use a password with at least 8 characters.' });
		}

		const allowed = await consumeRateLimit(
			db,
			clientAddressKey(event, 'account-signup'),
			SIGNUP_RATE_LIMIT,
			SIGNUP_RATE_WINDOW_MS
		);
		if (!allowed) {
			return fail(429, {
				message: 'Too many sign-up attempts from this network. Please try again later.'
			});
		}

		const callbackURL = absoluteCallbackURL(event.url.origin, returnTo);

		try {
			await event.locals.auth.api.signUpEmail({
				body: {
					name,
					email,
					password,
					callbackURL,
					newsletterOptIn
				},
				headers: event.request.headers
			});
		} catch (error) {
			if (error instanceof APIError) {
				if (error.status === 'UNPROCESSABLE_ENTITY') {
					return fail(422, {
						message: 'An account with this email may already exist. Try signing in instead.'
					});
				}
				return fail(400, { message: error.message || 'We could not create your account.' });
			}
			console.error('Email sign-up failed.', error);
			return fail(500, { message: 'We could not create your account. Please try again.' });
		}

		const redirectUrl = new URL('/signup', event.url.origin);
		redirectUrl.searchParams.set('status', 'check-email');
		if (returnTo !== '/account') redirectUrl.searchParams.set('returnTo', returnTo);
		redirect(303, `${redirectUrl.pathname}${redirectUrl.search}`);
	}
};
