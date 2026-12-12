<script lang="ts">
	import { resolve } from '$app/paths';
	import NewsletterSignup from '$lib/components/NewsletterSignup.svelte';
	import { topicLabel } from '$lib/newsletter-shared';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const dateFormatter = new Intl.DateTimeFormat('en-US', {
		year: 'numeric',
		month: 'long',
		day: 'numeric'
	});

	const shareUrl = $derived(
		typeof window === 'undefined'
			? `https://morelordgaming.com/newsletter/${data.issue.slug}`
			: window.location.href
	);
</script>

<svelte:head>
	<title>{data.issue.title} | Morelord Newsletter</title>
	{#if data.issue.previewText}
		<meta name="description" content={data.issue.previewText} />
	{/if}
</svelte:head>

<section class="page-hero compact-hero">
	<div class="shell">
		<div class="eyebrow">{topicLabel(data.issue.topic)}</div>
		<h1>{data.issue.title}</h1>
		<p class="lead newsletter-issue-lead">
			{#if data.issue.publishedAt}
				<time datetime={new Date(data.issue.publishedAt).toISOString()}
					>{dateFormatter.format(data.issue.publishedAt)}</time
				>
			{:else}
				Draft preview
			{/if}
			{#if data.viewerIsAdmin && data.issue.status === 'draft'}
				<span class="tag status-draft">Draft</span>
			{/if}
		</p>
	</div>
</section>

<section class="section brand-panel-section">
	<div class="shell newsletter-read-layout">
		<div class="card newsletter-read-toolbar">
			<a href={resolve('/newsletter')}>← Back to archive</a>
			<a
				href={`mailto:?subject=${encodeURIComponent(data.issue.title)}&body=${encodeURIComponent(`Read this issue: ${shareUrl}`)}`}
				>Share by email</a
			>
		</div>

		<article class="card newsletter-body prose">
			<!-- eslint-disable-next-line svelte/no-at-html-tags -->
			{@html data.bodyHtml}
		</article>

		<NewsletterSignup heading="Get the next issue" compact />
	</div>
</section>

<style>
	.newsletter-issue-lead {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
	}

	.newsletter-read-layout {
		display: grid;
		gap: 1.25rem;
		max-width: 46rem;
	}

	.newsletter-read-toolbar {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.75rem;
		font-weight: 700;
	}

	.newsletter-body :global(h2),
	.newsletter-body :global(h3),
	.newsletter-body :global(h4) {
		margin-top: 1.5rem;
		color: #ffd35b;
	}

	.newsletter-body :global(p),
	.newsletter-body :global(ul),
	.newsletter-body :global(ol) {
		color: #e8dfd0;
		line-height: 1.7;
	}

	.newsletter-body :global(a) {
		color: #e5a62d;
	}

	.tag.status-draft {
		background: #5a3a12;
		color: #ffd35b;
	}

	.newsletter-body :global(.newsletter-youtube) {
		margin: 1.5rem 0;
		max-width: 100%;
	}

	.newsletter-body :global(.newsletter-youtube__frame) {
		position: relative;
		width: 100%;
		padding-bottom: 56.25%;
		height: 0;
		overflow: hidden;
		border-radius: 8px;
		background: #0e0b09;
	}

	.newsletter-body :global(.newsletter-youtube__frame iframe) {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		border: 0;
	}

	.newsletter-body :global(.newsletter-youtube__caption) {
		margin-top: 0.5rem;
		font-size: 0.95rem;
		color: #c9b89a;
	}
</style>
