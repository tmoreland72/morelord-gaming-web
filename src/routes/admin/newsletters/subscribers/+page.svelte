<script lang="ts">
	import { enhance } from '$app/forms';
	import type { NewsletterSubscribeTopic } from '$lib/newsletter-shared';
	import type { PageData } from './$types';

	type StatusFilter = 'all' | 'subscribed' | 'unsubscribed';
	type TopicFilter = 'all' | NewsletterSubscribeTopic;

	let { data, form }: { data: PageData; form?: import('./$types').ActionData } = $props();

	let search = $state('');
	let statusFilter = $state<StatusFilter>('all');
	let topicFilter = $state<TopicFilter>('all');

	const visible = $derived(
		data.subscribers.filter((subscriber) => {
			const needle = search.trim().toLowerCase();
			const searchMatch =
				!needle ||
				subscriber.email.toLowerCase().includes(needle) ||
				(subscriber.firstName?.toLowerCase().includes(needle) ?? false);

			const statusMatch =
				statusFilter === 'all' ||
				(statusFilter === 'subscribed' ? !subscriber.unsubscribed : subscriber.unsubscribed);

			const topicMatch =
				topicFilter === 'all' ||
				(!subscriber.unsubscribed &&
					(topicFilter === 'adventures'
						? subscriber.adventuresOptedIn
						: topicFilter === 'tools'
							? subscriber.toolsOptedIn
							: subscriber.shopOptedIn));

			return searchMatch && statusMatch && topicMatch;
		})
	);

	function formatWhen(value: number | null): string {
		if (!value) return '—';
		return new Date(value).toLocaleString();
	}
</script>

<svelte:head>
	<title>Newsletter subscribers | Morelord Administration</title>
	<meta name="robots" content="noindex,nofollow" />
</svelte:head>

<section class="page-hero compact-hero">
	<div class="shell">
		<div class="eyebrow">Morelord administration</div>
		<h1>Newsletter subscribers</h1>
		<p class="lead">
			Everyone who has signed up for a Morelord newsletter list, synced from the website and Resend.
		</p>
		{#if !data.resendConfigured}
			<p class="form-error">
				Resend is not configured. Add <code>RESEND_API_KEY</code> to enable syncing.
			</p>
		{/if}
	</div>
</section>

<section class="section brand-panel-section">
	<div class="shell admin-dashboard subscribers-page">
		{#if form?.syncSuccess}<div class="success-banner" role="status">{form.syncSuccess}</div>{/if}
		{#if form?.syncError}<div class="error-banner" role="alert">{form.syncError}</div>{/if}

		<div class="subscriber-summary">
			<button
				type="button"
				class="card metric-filter"
				class:active={statusFilter === 'all' && topicFilter === 'all'}
				onclick={() => {
					statusFilter = 'all';
					topicFilter = 'all';
				}}
			>
				<span>Total signups</span><strong>{data.summary.total}</strong>
			</button>
			<button
				type="button"
				class="card metric-filter healthy"
				class:active={statusFilter === 'subscribed' && topicFilter === 'all'}
				onclick={() => {
					statusFilter = 'subscribed';
					topicFilter = 'all';
				}}
			>
				<span>Subscribed</span><strong>{data.summary.subscribed}</strong>
			</button>
			<button
				type="button"
				class="card metric-filter muted"
				class:active={statusFilter === 'unsubscribed'}
				onclick={() => {
					statusFilter = 'unsubscribed';
					topicFilter = 'all';
				}}
			>
				<span>Unsubscribed</span><strong>{data.summary.unsubscribed}</strong>
			</button>
			<button
				type="button"
				class="card metric-filter topic"
				class:active={topicFilter === 'adventures'}
				onclick={() => {
					statusFilter = 'subscribed';
					topicFilter = 'adventures';
				}}
			>
				<span>Adventures</span><strong>{data.summary.adventures}</strong>
			</button>
			<button
				type="button"
				class="card metric-filter topic"
				class:active={topicFilter === 'tools'}
				onclick={() => {
					statusFilter = 'subscribed';
					topicFilter = 'tools';
				}}
			>
				<span>Tools</span><strong>{data.summary.tools}</strong>
			</button>
			<button
				type="button"
				class="card metric-filter topic"
				class:active={topicFilter === 'shop'}
				onclick={() => {
					statusFilter = 'subscribed';
					topicFilter = 'shop';
				}}
			>
				<span>Shop</span><strong>{data.summary.shop}</strong>
			</button>
		</div>

		<div class="card subscriber-controls">
			<label>
				<span>Search subscribers</span>
				<input
					bind:value={search}
					placeholder="Email or first name"
					autocomplete="off"
					spellcheck="false"
				/>
			</label>
			<div class="subscriber-toolbar">
				<div class="filter-buttons" aria-label="Subscriber filters">
					<button
						type="button"
						class:active={statusFilter === 'all' && topicFilter === 'all'}
						onclick={() => {
							statusFilter = 'all';
							topicFilter = 'all';
						}}>All</button
					>
					<button
						type="button"
						class:active={statusFilter === 'subscribed' && topicFilter === 'all'}
						onclick={() => {
							statusFilter = 'subscribed';
							topicFilter = 'all';
						}}>Subscribed</button
					>
					<button
						type="button"
						class:active={statusFilter === 'unsubscribed'}
						onclick={() => {
							statusFilter = 'unsubscribed';
							topicFilter = 'all';
						}}>Unsubscribed</button
					>
					<button
						type="button"
						class:active={topicFilter === 'adventures'}
						onclick={() => {
							statusFilter = 'subscribed';
							topicFilter = 'adventures';
						}}>Adventures</button
					>
					<button
						type="button"
						class:active={topicFilter === 'tools'}
						onclick={() => {
							statusFilter = 'subscribed';
							topicFilter = 'tools';
						}}>Tools</button
					>
					<button
						type="button"
						class:active={topicFilter === 'shop'}
						onclick={() => {
							statusFilter = 'subscribed';
							topicFilter = 'shop';
						}}>Shop</button
					>
				</div>
				<form method="POST" action="?/sync" use:enhance>
					<button type="submit" class="sync-button" disabled={!data.resendConfigured}
						>Sync from Resend</button
					>
				</form>
			</div>
			<small>
				Last synced {formatWhen(data.lastSyncedAt)} · Sync pulls Resend contacts and topic preferences
				into D1.
			</small>
		</div>

		{#if visible.length === 0}
			<article class="card">
				<h3>No subscribers match</h3>
				<p>
					{#if data.subscribers.length === 0}
						No subscribers are in D1 yet. Use Sync from Resend or wait for the next website signup.
					{:else}
						Try a different search or filter.
					{/if}
				</p>
			</article>
		{:else}
			<div class="subscriber-list">
				{#each visible as subscriber (subscriber.email)}
					<article class="card subscriber-record">
						<header class="subscriber-record-header">
							<div>
								<div class="record-tags">
									<span
										class="tag"
										class:status-subscribed={!subscriber.unsubscribed}
										class:status-unsubscribed={subscriber.unsubscribed}
									>
										{subscriber.unsubscribed ? 'Unsubscribed' : 'Subscribed'}
									</span>
								</div>
								<h2>{subscriber.firstName ?? subscriber.email}</h2>
								{#if subscriber.firstName}
									<p class="subscriber-email">{subscriber.email}</p>
								{/if}
							</div>
							<dl class="subscriber-dates">
								<div>
									<dt>Signed up</dt>
									<dd>{formatWhen(subscriber.createdAt)}</dd>
								</div>
								<div>
									<dt>Last synced</dt>
									<dd>{formatWhen(subscriber.lastSyncedAt)}</dd>
								</div>
							</dl>
						</header>

						<div class="subscriber-topics" aria-label="Topic preferences">
							{#each ['adventures', 'tools', 'shop'] as topic (topic)}
								{@const optedIn =
									topic === 'adventures'
										? subscriber.adventuresOptedIn
										: topic === 'tools'
											? subscriber.toolsOptedIn
											: subscriber.shopOptedIn}
								<span
									class="tag topic-pill"
									class:topic-in={optedIn && !subscriber.unsubscribed}
									class:topic-out={!optedIn || subscriber.unsubscribed}
								>
									{subscriber.topicLabels[topic as keyof typeof subscriber.topicLabels]}
									{#if subscriber.unsubscribed}
										· opted out
									{:else if optedIn}
										· opted in
									{:else}
										· opted out
									{/if}
								</span>
							{/each}
						</div>
					</article>
				{/each}
			</div>
		{/if}
	</div>
</section>

<style>
	.subscriber-summary {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
		gap: 0.75rem;
		margin-bottom: 1rem;
	}

	.metric-filter {
		display: grid;
		gap: 0.35rem;
		padding: 0.85rem 0.9rem;
		border: 1px solid #d49b2c33;
		background: #15100c;
		color: inherit;
		text-align: left;
		cursor: pointer;
	}

	.metric-filter span {
		color: #998c79;
		font-size: 0.72rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.metric-filter strong {
		color: var(--gold-light);
		font-size: 1.35rem;
		line-height: 1;
	}

	.metric-filter.active {
		border-color: #e5a62d;
		box-shadow: 0 0 0 1px #e5a62d55 inset;
	}

	.metric-filter.healthy strong {
		color: #9fd8a8;
	}

	.metric-filter.muted strong {
		color: #c7baa6;
	}

	.subscriber-controls {
		display: grid;
		gap: 0.75rem;
		margin-bottom: 1rem;
	}

	.subscriber-controls label {
		display: grid;
		gap: 0.4rem;
	}

	.subscriber-controls label span {
		color: #e8d7b9;
		font-size: 0.78rem;
		font-weight: 800;
	}

	.subscriber-controls input {
		width: 100%;
		min-height: 43px;
		padding: 0.65rem 0.8rem;
		border: 1px solid #d49b2c55;
		border-radius: 8px;
		background: #100c09;
		color: #fff1d3;
		font: inherit;
	}

	.subscriber-controls input:focus {
		outline: none;
		border-color: var(--gold-light);
		box-shadow: 0 0 0 3px #e5a51220;
	}

	.subscriber-toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.filter-buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}

	.filter-buttons button {
		min-height: 39px;
		padding: 0.45rem 0.75rem;
		border: 1px solid #d49b2c40;
		border-radius: 999px;
		background: transparent;
		color: #c7baa6;
		font-size: 0.82rem;
		font-weight: 700;
		cursor: pointer;
	}

	.filter-buttons button.active {
		color: #1a120c;
		background: #e5a62d;
		border-color: #e5a62d;
	}

	.sync-button {
		min-height: 39px;
		padding: 0.45rem 0.85rem;
		border: 1px solid #d49b2c66;
		border-radius: 8px;
		background: #1a130d;
		color: #f3d58c;
		font-weight: 800;
		cursor: pointer;
	}

	.sync-button:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	.subscriber-controls small {
		color: #817568;
	}

	.subscriber-list {
		display: grid;
		gap: 0.85rem;
	}

	.subscriber-record-header {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 0.85rem;
	}

	.subscriber-record h2 {
		margin: 0.35rem 0 0.15rem;
		font-size: 1.25rem;
	}

	.subscriber-email {
		margin: 0;
		color: #c7baa6;
	}

	.record-tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}

	.tag.status-subscribed {
		color: #19311f;
		background: #9fd8a8;
	}

	.tag.status-unsubscribed {
		color: #f0e6d4;
		background: #4a4035;
	}

	.subscriber-dates {
		display: grid;
		gap: 0.55rem;
		margin: 0;
		min-width: min(100%, 220px);
	}

	.subscriber-dates div {
		display: grid;
		gap: 0.1rem;
	}

	.subscriber-dates dt {
		margin: 0;
		color: #998c79;
		font-size: 0.72rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.subscriber-dates dd {
		margin: 0;
		color: #e8d7b9;
		font-size: 0.92rem;
	}

	.subscriber-topics {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
	}

	.topic-pill {
		font-size: 0.78rem;
	}

	.topic-pill.topic-in {
		color: #1a120c;
		background: #e5a62d;
	}

	.topic-pill.topic-out {
		color: #c7baa6;
		background: #2a2118;
	}

	.success-banner,
	.error-banner {
		margin-bottom: 1rem;
		padding: 0.85rem 1rem;
		border-radius: 8px;
	}

	.success-banner {
		color: #d9f5dc;
		background: #1c3321;
		border: 1px solid #4a8d57;
	}

	.error-banner {
		color: #ffd8d5;
		background: #3a1715;
		border: 1px solid #8c4540;
	}
</style>
