<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function statusLabel(status: string): string {
		return status === 'published' ? 'Published' : 'Draft';
	}
</script>

<svelte:head>
	<title>Newsletters | Morelord Administration</title>
	<meta name="robots" content="noindex,nofollow" />
</svelte:head>

<section class="page-hero compact-hero">
	<div class="shell">
		<div class="eyebrow">Morelord administration</div>
		<h1>Newsletters</h1>
		<p class="lead">
			Draft website issues, preview email rendering, and publish Resend broadcasts to the Morelord
			list.
		</p>
		{#if !data.resendConfigured}
			<p class="form-error">
				Resend is not configured. Add <code>RESEND_API_KEY</code> to the worker.
			</p>
		{/if}
	</div>
</section>

<section class="section brand-panel-section">
	<div class="shell admin-dashboard">
		<div class="admin-toolbar">
			<a class="button" href={resolve('/admin/newsletters/new')}>New issue</a>
		</div>

		{#if data.issues.length === 0}
			<article class="card">
				<h3>No newsletter issues yet</h3>
				<p>Create a draft to publish on the site and optionally send through Resend.</p>
			</article>
		{:else}
			<div class="admin-product-list">
				{#each data.issues as issue (issue.id)}
					<article class="card admin-product-row">
						<div class="admin-product-main">
							<div class="admin-product-title">
								<span class="tag status-{issue.status}">{statusLabel(issue.status)}</span>
								<span class="tag">{issue.topicLabel}</span>
								<h2>{issue.title}</h2>
							</div>
							<small><code>{issue.slug}</code></small>
							<p>{issue.subject}</p>
						</div>

						<div class="admin-product-metrics">
							<div>
								<strong>{issue.broadcastStatus}</strong><span>Resend broadcast</span>
							</div>
						</div>

						<a class="button secondary" href={resolve('/admin/newsletters/[id]', { id: issue.id })}
							>Edit issue</a
						>
					</article>
				{/each}
			</div>
		{/if}
	</div>
</section>
