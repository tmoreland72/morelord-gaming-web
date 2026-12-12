<script lang="ts">
	import { resolve } from '$app/paths';
	import NewsletterSignup from '$lib/components/NewsletterSignup.svelte';
	import { topicLabel, type NewsletterIssueTopic } from '$lib/newsletter-shared';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const dateFormatter = new Intl.DateTimeFormat('en-US', {
		year: 'numeric',
		month: 'long',
		day: 'numeric'
	});

	const filters: Array<{ value: NewsletterIssueTopic | 'all'; label: string }> = [
		{ value: 'all', label: 'All' },
		{ value: 'adventures', label: 'Adventures' },
		{ value: 'tools', label: 'Tools' },
		{ value: 'shop', label: 'Shop' }
	];
</script>

<svelte:head>
	<title>Newsletter | Morelord Gaming</title>
	<meta
		name="description"
		content="Subscribe to Morelord Gaming newsletters and browse published issues about adventures, Foundry tools, and the shop."
	/>
</svelte:head>

<section class="page-hero compact-hero">
	<div class="shell">
		<div class="eyebrow">Stay in touch</div>
		<h1>Morelord newsletter</h1>
		<p class="lead">
			Adventure openings, Foundry module updates, and shop news—delivered when there is something
			worth sharing.
		</p>
	</div>
</section>

<section class="section brand-panel-section">
	<div class="shell newsletter-archive-layout">
		<NewsletterSignup />

		<div class="newsletter-archive">
			<div class="section-heading newsletter-archive-heading">
				<div>
					<div class="eyebrow">Published issues</div>
					<h2>Newsletter archive</h2>
				</div>
				<form
					method="GET"
					action={resolve('/newsletter')}
					class="newsletter-filter"
					aria-label="Filter by topic"
				>
					{#each filters as filter (filter.value)}
						<button
							type="submit"
							class:active={(filter.value === 'all' && !data.topicFilter) ||
								data.topicFilter === filter.value}
							{...(filter.value === 'all' ? {} : { name: 'topic', value: filter.value })}
							>{filter.label}</button
						>
					{/each}
				</form>
			</div>

			{#if data.issues.length === 0}
				<article class="card">
					<h3>No published issues yet</h3>
					<p>Subscribe above and check back after the first newsletter goes live.</p>
				</article>
			{:else}
				<div class="newsletter-issue-list">
					{#each data.issues as issue (issue.id)}
						<article class="card newsletter-issue-card">
							<div class="newsletter-issue-meta">
								<span class="tag">{topicLabel(issue.topic)}</span>
								{#if issue.publishedAt}
									<time datetime={new Date(issue.publishedAt).toISOString()}
										>{dateFormatter.format(issue.publishedAt)}</time
									>
								{/if}
							</div>
							<h3>
								<a href={resolve('/newsletter/[slug]', { slug: issue.slug })}>{issue.title}</a>
							</h3>
							{#if issue.previewText}<p>{issue.previewText}</p>{/if}
						</article>
					{/each}
				</div>
			{/if}
		</div>
	</div>
</section>

<style>
	.newsletter-archive-layout {
		display: grid;
		gap: 2rem;
	}

	.newsletter-archive-heading {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1rem;
	}

	.newsletter-filter {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
	}

	.newsletter-filter button {
		padding: 0.45rem 0.8rem;
		border: 1px solid #d49b2c40;
		border-radius: 999px;
		font-size: 0.82rem;
		font-weight: 700;
		color: #c7baa6;
		background: transparent;
		cursor: pointer;
	}

	.newsletter-filter button.active {
		color: #1a120c;
		background: #e5a62d;
		border-color: #e5a62d;
	}

	.newsletter-issue-list {
		display: grid;
		gap: 1rem;
	}

	.newsletter-issue-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		margin-bottom: 0.65rem;
		font-size: 0.88rem;
		color: #aa9d89;
	}

	.newsletter-issue-card h3 {
		margin: 0 0 0.35rem;
		font-size: 1.35rem;
	}

	.newsletter-issue-card p {
		margin: 0;
		color: #c7baa6;
	}
</style>
