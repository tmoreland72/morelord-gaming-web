import { env } from '$env/dynamic/private';
import { getRequestEvent } from '$app/server';
import { APIError } from 'better-auth/api';
import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getDb } from '$lib/server/db';
import { sendAccountVerificationEmail } from '$lib/server/account-email';
import { afterUserEmailVerified } from '$lib/server/account-signup';
import { onDiscordSignInSession } from '$lib/server/discord-auth-link';

export type AuthProviderName = 'google' | 'discord';

export function configuredAuthProviders(): Record<AuthProviderName, boolean> {
	return {
		google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
		discord: Boolean(env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_SECRET)
	};
}

function socialProviders() {
	const providers: NonNullable<Parameters<typeof betterAuth>[0]>['socialProviders'] = {};
	const configured = configuredAuthProviders();

	if (configured.discord) {
		providers.discord = {
			clientId: env.DISCORD_CLIENT_ID!,
			clientSecret: env.DISCORD_CLIENT_SECRET!,
			// Better Auth defaults Discord to prompt=none so an existing Discord
			// session can sign in without another consent screen. The separate
			// role-link flow sets prompt=consent on its own authorize URL.
			mapProfileToUser(profile) {
				if (!profile.email || !profile.verified) {
					throw new APIError('FORBIDDEN', {
						message: 'Verify your Discord email before signing in.'
					});
				}
				return {};
			}
		};
	}

	if (configured.google) {
		providers.google = {
			clientId: env.GOOGLE_CLIENT_ID!,
			clientSecret: env.GOOGLE_CLIENT_SECRET!,
			// Omitting prompt lets Google reuse the browser's current session.
			// select_account shows the account chooser on every sign-in.
			prompt: 'select_account'
		};
	}

	return providers;
}

function normalizedBaseUrl(baseURL?: string): string {
	return (baseURL || env.ORIGIN || 'http://localhost:5173').replace(/\/$/, '');
}

export const createAuth = (d1: D1Database, baseURL?: string) => {
	const resolvedBaseURL = normalizedBaseUrl(baseURL);

	const platform = { env: { DB: d1 } } as App.Platform;

	return betterAuth({
		baseURL: resolvedBaseURL,
		secret: env.BETTER_AUTH_SECRET,
		database: drizzleAdapter(getDb(d1), { provider: 'sqlite' }),
		user: {
			additionalFields: {
				newsletterOptIn: {
					type: 'boolean',
					required: false,
					defaultValue: false,
					input: true,
					returned: false
				},
				welcomeEmailSentAt: {
					type: 'date',
					required: false,
					input: false,
					returned: false
				}
			}
		},
		emailAndPassword: {
			enabled: true,
			requireEmailVerification: true,
			autoSignIn: false
		},
		emailVerification: {
			sendOnSignUp: true,
			autoSignInAfterVerification: true,
			expiresIn: 60 * 60,
			async sendVerificationEmail({ user, url }) {
				try {
					await sendAccountVerificationEmail({ to: user.email, verificationUrl: url }, platform);
				} catch (cause) {
					console.error('Failed to send account verification email.', {
						email: user.email,
						cause
					});
				}
			},
			async afterEmailVerification(user) {
				try {
					await afterUserEmailVerified(d1, platform, user);
				} catch (cause) {
					console.error('Post-verification account onboarding failed.', {
						userId: user.id,
						cause
					});
				}
			}
		},
		socialProviders: socialProviders(),
		trustedOrigins: [resolvedBaseURL],
		// Vitest skips origin checks unless this is set. Production already checks them.
		advanced: { disableOriginCheck: false },
		account: {
			accountLinking: {
				enabled: true,
				trustedProviders: ['google']
			}
		},
		databaseHooks: {
			session: {
				create: {
					after: async (session) => {
						try {
							await onDiscordSignInSession(d1, session.userId);
						} catch (cause) {
							console.error('Discord auto-link after sign-in failed.', cause);
						}
					}
				}
			}
		},
		plugins: [sveltekitCookies(getRequestEvent)]
	});
};

/** CLI-only instance used by Better Auth schema generation. */
export const auth = createAuth(null!, env.ORIGIN);
