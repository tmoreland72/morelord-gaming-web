<script lang="ts">
	import FaCheckbox from '$lib/components/FaCheckbox.svelte';
	import { type NewsletterSubscribeTopic, topicLabel } from '$lib/newsletter-shared';

	let {
		heading = 'Join the Morelord newsletter',
		compact = false
	}: {
		heading?: string;
		compact?: boolean;
	} = $props();

	let email = $state('');
	let firstName = $state('');
	let website = $state('');
	let adventures = $state(true);
	let tools = $state(true);
	let shop = $state(true);
	let loading = $state(false);
	let errorMessage = $state('');
	let confirmed = $state(false);

	const allSelected = $derived(adventures && tools && shop);

	function setAll(value: boolean) {
		adventures = value;
		tools = value;
		shop = value;
	}

	function selectedTopics(): NewsletterSubscribeTopic[] {
		const topics: NewsletterSubscribeTopic[] = [];
		if (adventures) topics.push('adventures');
		if (tools) topics.push('tools');
		if (shop) topics.push('shop');
		return topics;
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		errorMessage = '';
		loading = true;
		try {
			const response = await fetch('/api/newsletter/subscribe', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					email,
					firstName,
					website,
					topics: selectedTopics()
				})
			});
			const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
			if (!response.ok) {
				errorMessage = payload.error ?? 'We could not add you right now. Please try again.';
				return;
			}
			confirmed = true;
		} catch {
			errorMessage = 'We could not add you right now. Please try again.';
		} finally {
			loading = false;
		}
	}
</script>

{#if confirmed}
	<div class="card newsletter-signup {compact ? 'compact' : ''}" role="status">
		<h3>You are subscribed</h3>
		<p>Thanks for joining. Watch your inbox for Morelord Adventures, Tools, and Shop updates.</p>
	</div>
{:else}
	<form class="card newsletter-signup form-grid {compact ? 'compact' : ''}" onsubmit={submit}>
		<div class="newsletter-signup-copy form-span-2">
			<div class="eyebrow">Newsletter</div>
			<h3>{heading}</h3>
			<p>Choose the lists you want. Unsubscribe anytime from any email we send.</p>
		</div>

		{#if errorMessage}<p class="form-error form-span-2">{errorMessage}</p>{/if}

		<label>
			<span>Email *</span>
			<input
				type="email"
				name="email"
				autocomplete="email"
				required
				maxlength="254"
				placeholder="you@example.com"
				bind:value={email}
				disabled={loading}
			/>
		</label>

		<label>
			<span>First name <small>(optional)</small></span>
			<input
				type="text"
				name="firstName"
				autocomplete="given-name"
				maxlength="80"
				placeholder="Adventurer"
				bind:value={firstName}
				disabled={loading}
			/>
		</label>

		<fieldset class="newsletter-topic-fieldset form-span-2">
			<legend>Lists</legend>
			<div class="newsletter-topic-list">
				<FaCheckbox
					controlled
					checked={allSelected}
					disabled={loading}
					onchange={(event) => setAll(event.currentTarget.checked)}
				>
					<strong>All Morelord Gaming</strong>
					<small>Every topic below</small>
				</FaCheckbox>
				<div class="newsletter-topic-divider" role="presentation"></div>
				<FaCheckbox bind:checked={adventures} disabled={loading}>
					{topicLabel('adventures')}
					<small>Adventure openings and campaign news</small>
				</FaCheckbox>
				<FaCheckbox bind:checked={tools} disabled={loading}>
					{topicLabel('tools')}
					<small>Foundry module updates and releases</small>
				</FaCheckbox>
				<FaCheckbox bind:checked={shop} disabled={loading}>
					{topicLabel('shop')}
					<small>Shop drops and product news</small>
				</FaCheckbox>
			</div>
		</fieldset>

		<label class="support-honeypot" aria-hidden="true">
			<span>Website</span><input
				name="website"
				tabindex="-1"
				autocomplete="off"
				bind:value={website}
			/>
		</label>

		<button class="button primary form-span-2" type="submit" disabled={loading}>
			{loading ? 'Subscribing…' : 'Subscribe'}
		</button>
	</form>
{/if}

<style>
	.newsletter-signup {
		gap: 1rem;
	}

	.newsletter-signup.compact h3 {
		font-size: 1.35rem;
	}

	.newsletter-signup-copy p {
		margin: 0.35rem 0 0;
		color: #c7baa6;
	}

	fieldset.newsletter-topic-fieldset {
		margin: 0;
		padding: 0.65rem 0.85rem 0.75rem;
		border: 1px solid #d7a53e55;
		border-radius: 8px;
		background: #100c09;
	}

	fieldset.newsletter-topic-fieldset legend {
		padding: 0 0.35rem;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #c9a227;
	}

	.newsletter-topic-list {
		display: grid;
		gap: 0.1rem;
		margin-top: 0.25rem;
	}

	.newsletter-topic-divider {
		height: 1px;
		margin: 0.35rem 0.5rem 0.5rem;
		background: linear-gradient(90deg, transparent, #d49b2c44, transparent);
	}
</style>
