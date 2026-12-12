<script lang="ts">
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';

	const keepForm: SubmitFunction =
		() =>
		async ({ update }) => {
			await update({ reset: false, invalidateAll: true });
		};
	import { topicLabel } from '$lib/newsletter-shared';
	import type { PageData } from './$types';

	type ActionResult = {
		formError?: string;
		saved?: boolean;
		published?: boolean;
		unpublished?: boolean;
		testSent?: boolean;
		broadcastCreated?: boolean;
		broadcastSent?: boolean;
		previewHtml?: string;
	} | null;

	let { data, form }: { data: PageData; form: ActionResult } = $props();

	let testEmail = $state('');
	let confirmSend = $state(false);

	const previewHtml = $derived(form?.previewHtml ?? data.previewHtml ?? '');
</script>

<svelte:head>
	<title>{data.isNew ? 'New newsletter' : 'Edit newsletter'} | Morelord Administration</title>
	<meta name="robots" content="noindex,nofollow" />
</svelte:head>

<section class="page-hero compact-hero">
	<div class="shell">
		<div class="eyebrow">Morelord administration</div>
		<h1>{data.isNew ? 'New newsletter issue' : 'Edit newsletter issue'}</h1>
		<p class="lead">
			Paste Markdown from the Google Doc template, preview rendering, then publish or broadcast.
		</p>
	</div>
</section>

<section class="section brand-panel-section">
	<div class="shell newsletter-admin-layout">
		{#if form?.formError}<p class="form-error">{form.formError}</p>{/if}
		{#if form?.saved}<p class="support-success" role="status">Draft saved.</p>{/if}
		{#if form?.published}<p class="support-success" role="status">Published to the website.</p>{/if}
		{#if form?.unpublished}<p class="support-success" role="status">
				Issue moved back to draft.
			</p>{/if}
		{#if form?.testSent}<p class="support-success" role="status">Test email sent.</p>{/if}
		{#if form?.broadcastCreated}<p class="support-success" role="status">
				Resend broadcast draft created.
			</p>{/if}
		{#if form?.broadcastSent}<p class="support-success" role="status">Broadcast sent.</p>{/if}

		<form
			method="POST"
			action="?/save"
			class="card form-grid newsletter-admin-form"
			use:enhance={keepForm}
		>
			<label class="form-span-2">
				<span>Title *</span>
				<input name="title" value={data.issue?.title ?? ''} required maxlength="180" />
			</label>
			<label>
				<span>Slug</span>
				<input
					name="slug"
					value={data.issue?.slug ?? ''}
					maxlength="80"
					placeholder="auto-from-title"
				/>
			</label>
			<label>
				<span>Website status</span>
				<select name="status" value={data.issue?.status ?? 'draft'}>
					<option value="draft">Draft</option>
					<option value="published">Published</option>
				</select>
			</label>
			<label>
				<span>Topic</span>
				<select name="topic" value={data.issue?.topic ?? 'all'}>
					<option value="adventures">{topicLabel('adventures')}</option>
					<option value="tools">{topicLabel('tools')}</option>
					<option value="shop">{topicLabel('shop')}</option>
					<option value="all">{topicLabel('all')}</option>
				</select>
			</label>
			<label class="form-span-2">
				<span>Email subject *</span>
				<input name="subject" value={data.issue?.subject ?? ''} required maxlength="200" />
			</label>
			<label class="form-span-2">
				<span>Preview text</span>
				<input name="previewText" value={data.issue?.previewText ?? ''} maxlength="240" />
			</label>
			<label class="form-span-2">
				<span>Markdown body *</span>
				<textarea name="bodyMarkdown" rows="18" required>{data.issue?.bodyMarkdown ?? ''}</textarea>
			</label>
			<div class="form-span-2 newsletter-admin-actions">
				<button class="button primary" type="submit">Save draft</button>
				<button class="button secondary" formaction="?/preview" formmethod="POST" type="submit"
					>Refresh preview</button
				>
				{#if data.issue}
					<a
						class="button secondary"
						href={resolve('/newsletter/[slug]', { slug: data.issue.slug })}>View on site</a
					>
				{/if}
			</div>
		</form>

		<aside class="card newsletter-admin-preview">
			<div class="eyebrow">Live preview</div>
			<div class="newsletter-body prose">
				{#if previewHtml}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					{@html previewHtml}
				{:else}
					<p>Save or refresh preview to render Markdown.</p>
				{/if}
			</div>
		</aside>

		{#if !data.isNew && data.issue}
			<div class="card newsletter-admin-side-actions form-grid">
				<form method="POST" action="?/publish" use:enhance={keepForm}>
					<button class="button" type="submit" disabled={data.issue.status === 'published'}
						>Publish to website</button
					>
				</form>
				<form method="POST" action="?/unpublish" use:enhance={keepForm}>
					<button class="button secondary" type="submit" disabled={data.issue.status === 'draft'}
						>Unpublish</button
					>
				</form>

				{#if data.resendConfigured}
					<form
						method="POST"
						action="?/sendTest"
						class="form-span-2 newsletter-test-form"
						use:enhance={keepForm}
					>
						<label>
							<span>Send test email</span>
							<input
								name="testEmail"
								type="email"
								placeholder="preview@example.com"
								bind:value={testEmail}
								required
							/>
						</label>
						<button class="button secondary" type="submit">Send test</button>
					</form>

					<form method="POST" action="?/createBroadcast" use:enhance={keepForm}>
						<button
							class="button secondary"
							type="submit"
							disabled={Boolean(data.issue.resendBroadcastId)}>Create Resend broadcast draft</button
						>
					</form>

					<form method="POST" action="?/sendBroadcast" use:enhance={keepForm}>
						<label class="newsletter-send-confirm">
							<input type="checkbox" bind:checked={confirmSend} />
							<span>I am ready to send this broadcast to the list.</span>
						</label>
						<button
							class="button primary"
							type="submit"
							disabled={!data.issue.resendBroadcastId ||
								Boolean(data.issue.broadcastSentAt) ||
								!confirmSend}>Send broadcast</button
						>
					</form>
				{/if}
			</div>
		{/if}
	</div>
</section>

<style>
	.newsletter-admin-layout {
		display: grid;
		gap: 1.25rem;
	}

	@media (min-width: 980px) {
		.newsletter-admin-layout {
			grid-template-columns: 1.2fr 0.8fr;
			align-items: start;
		}

		.newsletter-admin-form {
			grid-column: 1;
		}

		.newsletter-admin-preview {
			grid-column: 2;
			grid-row: span 2;
			position: sticky;
			top: 1rem;
		}

		.newsletter-admin-side-actions {
			grid-column: 1;
		}
	}

	.newsletter-admin-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem;
	}

	.newsletter-test-form {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 0.75rem;
		align-items: end;
	}

	.newsletter-send-confirm {
		display: flex;
		align-items: flex-start;
		gap: 0.55rem;
		margin-bottom: 0.75rem;
	}

	.newsletter-body :global(a) {
		color: #e5a62d;
	}
</style>
