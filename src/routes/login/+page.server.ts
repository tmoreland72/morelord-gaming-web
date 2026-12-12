import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { configuredAuthProviders, type AuthProviderName } from '$lib/server/auth';
import { safeReturnTo, socialSignInRedirects } from '$lib/server/return-to';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	const returnTo = safeReturnTo(url.searchParams.get('returnTo'));
	if (locals.user) redirect(302, returnTo);

	return {
		providers: configuredAuthProviders(),
		returnTo
	};
};

export const actions: Actions = {
	signInEmail: async (event) => {
		const formData = await event.request.formData();
		const email = formData.get('email')?.toString().trim().toLowerCase() ?? '';
		const password = formData.get('password')?.toString() ?? '';
		const returnTo = safeReturnTo(formData.get('returnTo')?.toString() ?? null);

		if (!email || !password) {
			return fail(400, { message: 'Enter your email and password.' });
		}

		try {
			const result = await event.locals.auth.api.signInEmail({
				body: { email, password, callbackURL: returnTo },
				headers: event.request.headers
			});
			if (result.user) redirect(302, returnTo);
		} catch (error) {
			if (error instanceof APIError) {
				const verifyHint =
					error.status === 'FORBIDDEN' && /verify/i.test(error.message)
						? ' Check your inbox for the verification link we sent when you signed up.'
						: '';
				return fail(400, {
					message: (error.message || 'Sign-in failed.') + verifyHint
				});
			}
			console.error('Email sign-in failed.', error);
			return fail(500, { message: 'Sign-in failed. Please try again.' });
		}

		return fail(400, { message: 'Sign-in failed. Please try again.' });
	},

	signInSocial: async (event) => {
		const formData = await event.request.formData();
		const provider = formData.get('provider')?.toString() as AuthProviderName | undefined;
		const returnTo = safeReturnTo(formData.get('returnTo')?.toString() ?? null);
		const providers = configuredAuthProviders();

		if (!provider || (provider !== 'discord' && provider !== 'google')) {
			return fail(400, { message: 'Unsupported sign-in provider.' });
		}

		if (!providers[provider]) {
			return fail(503, {
				message: `${provider === 'google' ? 'Google' : 'Discord'} sign-in is not configured.`
			});
		}

		const result = await event.locals.auth.api.signInSocial({
			body: {
				provider,
				disableRedirect: true,
				...socialSignInRedirects(event.url.origin, returnTo)
			}
		});

		if (result.url) redirect(302, result.url);
		return fail(400, {
			message: 'Sign-in could not be started. Confirm the OAuth application settings.'
		});
	}
};
