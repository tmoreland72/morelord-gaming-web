<script lang="ts">
	import { resolve } from '$app/paths';
	import type { ActionData, PageData } from './$types';
	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>Sign in | Morelord Gaming</title>
	<meta
		name="description"
		content="Sign in to your Morelord Gaming account with Google or Discord."
	/>
</svelte:head>

<section class="page-hero account-hero login-hero">
	<div class="shell login-layout">
		<div>
			<div class="eyebrow">Morelord Gaming account</div>
			<h1>One account for every Morelord Tools module.</h1>
			<p class="lead">
				Sign in to manage subscriptions, connect Foundry installations, synchronize Discord benefits
				and view your product access.
			</p>
		</div>

		<div class="account-panel login-panel">
			<img src="/branding/morelord-mascot.png" alt="Morelord Gaming mascot" />
			<h2>Sign in</h2>
			<p>Sign in with email or a trusted identity provider.</p>
			<p class="login-crosslink">
				New here?
				<a href={resolve(`/signup?returnTo=${encodeURIComponent(data.returnTo)}`)}
					>Create your free account</a
				>
			</p>

			{#if form?.message}
				<p class="form-error" role="alert">{form.message}</p>
			{/if}

			<form class="email-signin-form form-grid" method="post" action="?/signInEmail">
				<input type="hidden" name="returnTo" value={data.returnTo} />
				<label class="form-span-2">
					<span>Email</span>
					<input type="email" name="email" autocomplete="email" required maxlength="254" />
				</label>
				<label class="form-span-2">
					<span>Password</span>
					<input type="password" name="password" autocomplete="current-password" required />
				</label>
				<button class="button primary full-button form-span-2" type="submit"
					>Sign in with email</button
				>
			</form>

			<div class="login-divider" role="presentation"><span>or</span></div>

			<div class="login-actions">
				{#if data.providers.google}
					<form method="post" action="?/signInSocial">
						<input type="hidden" name="provider" value="google" />
						<input type="hidden" name="returnTo" value={data.returnTo} />
						<button class="button full-button" type="submit">Continue with Google</button>
					</form>
				{:else}
					<button class="button full-button" disabled>Google sign-in not configured</button>
				{/if}

				{#if data.providers.discord}
					<form method="post" action="?/signInSocial">
						<input type="hidden" name="provider" value="discord" />
						<input type="hidden" name="returnTo" value={data.returnTo} />
						<button class="button full-button" type="submit">Continue with Discord</button>
					</form>
				{:else}
					<button class="button full-button" disabled>Discord sign-in not configured</button>
				{/if}
			</div>

			<small>
				Use a Discord account with a verified email. Signing in with Discord automatically links
				your Discord identity for Morelord Tools and Morelord Adventures role sync.
			</small>
		</div>
	</div>
</section>

<style>
	.email-signin-form {
		margin-top: 0.75rem;
		gap: 0.85rem;
	}

	.login-crosslink {
		margin: 0.35rem 0 0;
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
</style>
