<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();

	const tabs = [
		{ href: '/admin/newsletters', label: 'Issues' },
		{ href: '/admin/newsletters/subscribers', label: 'Subscribers' }
	] as const;

	function isActive(href: string): boolean {
		if (href === '/admin/newsletters/subscribers') {
			return page.url.pathname.startsWith(href);
		}
		return (
			page.url.pathname === href ||
			(page.url.pathname.startsWith('/admin/newsletters/') &&
				!page.url.pathname.startsWith('/admin/newsletters/subscribers'))
		);
	}
</script>

<nav class="newsletter-admin-subnav shell" aria-label="Newsletter administration">
	{#each tabs as tab (tab.href)}
		<a
			href={resolve(tab.href)}
			class:active={isActive(tab.href)}
			aria-current={isActive(tab.href) ? 'page' : undefined}>{tab.label}</a
		>
	{/each}
</nav>

{@render children()}

<style>
	.newsletter-admin-subnav {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
		margin: 0 auto 1.15rem;
		padding: 0 1.25rem;
	}

	.newsletter-admin-subnav a {
		padding: 0.45rem 0.85rem;
		border: 1px solid #d49b2c40;
		border-radius: 999px;
		font-size: 0.82rem;
		font-weight: 700;
		color: #c7baa6;
		background: transparent;
		text-decoration: none;
	}

	.newsletter-admin-subnav a:hover {
		color: #f5dfac;
		background: #d49b2c0d;
	}

	.newsletter-admin-subnav a.active {
		color: #1a120c;
		background: #e5a62d;
		border-color: #e5a62d;
	}
</style>
