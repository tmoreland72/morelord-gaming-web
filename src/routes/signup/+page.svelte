<script lang="ts">
	import { resolve } from '$app/paths';
	import FaCheckbox from '$lib/components/FaCheckbox.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let newsletterOptIn = $state(true);
</script>

<svelte:head>
	<title>Create account | Morelord Gaming</title>
	<meta
		name="description"
		content="Create your free Morelord Gaming account for Foundry Tools, memberships, and your dashboard."
	/>
</svelte:head>

<section class="page-hero account-hero login-hero">
	<div class="shell login-layout">
		<div>
			<div class="eyebrow">Morelord Gaming account</div>
			<h1>Create your free account.</h1>
			<p class="lead">
				One account connects Foundry Tools, memberships, Discord benefits, and your character
				dashboard. Verify your email to get started.
			</p>
			<p class="login-crosslink">
				Already have an account?
				<a href={resolve(`/login?returnTo=${encodeURIComponent(data.returnTo)}`)}>Sign in</a>
			</p>
		</div>

		<div class="account-panel login-panel">
			<img src="/branding/morelord-mascot.png" alt="Morelord Gaming mascot" />
			{#if data.checkEmail}
				<h2>Check your inbox</h2>
				<p>
					We sent a verification link to your email address. Open it to activate your account and
					receive your welcome message.
				</p>
				<p>
					<a
						class="text-link"
						href={resolve(`/login?returnTo=${encodeURIComponent(data.returnTo)}`)}
						>Back to sign in</a
					>
				</p>
			{:else}
				<h2>Create account</h2>
				<p>Use your email and a password, or continue with Google or Discord below.</p>

				{#if form?.message}
					<p class="form-error" role="alert">{form.message}</p>
				{/if}

				<form class="signup-form form-grid" method="post" action="?/signUpEmail">
					<input type="hidden" name="returnTo" value={data.returnTo} />

					<label class="form-span-2">
						<span>Name</span>
						<input type="text" name="name" autocomplete="name" required maxlength="120" />
					</label>

					<label class="form-span-2">
						<span>Email</span>
						<input type="email" name="email" autocomplete="email" required maxlength="254" />
					</label>

					<label class="form-span-2">
						<span>Password</span>
						<input
							type="password"
							name="password"
							autocomplete="new-password"
							required
							minlength="8"
						/>
						<small>At least 8 characters.</small>
					</label>

					<fieldset class="signup-newsletter-fieldset form-span-2">
						<FaCheckbox bind:checked={newsletterOptIn} name="newsletterOptIn">
							<strong>Email me Morelord newsletter updates</strong>
							<small>Adventures, Tools, and Shop news. Unsubscribe anytime.</small>
						</FaCheckbox>
					</fieldset>

					<button class="button primary full-button form-span-2" type="submit">
						Create account
					</button>
				</form>

				<div class="login-divider" role="presentation"><span>or</span></div>

				<div class="login-actions">
					{#if data.providers.google}
						<form method="post" action="/login?/signInSocial">
							<input type="hidden" name="provider" value="google" />
							<input type="hidden" name="returnTo" value={data.returnTo} />
							<button class="button full-button" type="submit">Continue with Google</button>
						</form>
					{/if}

					{#if data.providers.discord}
						<form method="post" action="/login?/signInSocial">
							<input type="hidden" name="provider" value="discord" />
							<input type="hidden" name="returnTo" value={data.returnTo} />
							<button class="button full-button" type="submit">Continue with Discord</button>
						</form>
					{/if}
				</div>
			{/if}
		</div>
	</div>
</section>

<style>
	.signup-form {
		margin-top: 0.75rem;
		gap: 0.85rem;
	}

	.signup-newsletter-fieldset {
		margin: 0;
		padding: 0.65rem 0.85rem 0.75rem;
		border: 1px solid #d7a53e55;
		border-radius: 8px;
		background: #100c09;
	}

	.login-crosslink {
		margin-top: 1rem;
		color: #c7baa6;
	}

	.login-crosslink a {
		color: #f0d28a;
		font-weight: 700;
	}

	.login-divider {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin: 1.1rem 0 0.35rem;
		color: #a89882;
		font-size: 0.85rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.login-divider::before,
	.login-divider::after {
		content: '';
		flex: 1;
		height: 1px;
		background: linear-gradient(90deg, transparent, #d49b2c44, transparent);
	}

	.text-link {
		color: #f0d28a;
		font-weight: 700;
	}
</style>
