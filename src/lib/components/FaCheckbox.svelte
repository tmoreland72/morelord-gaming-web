<script lang="ts">
	import type { Snippet } from 'svelte';
	import { FontAwesomeIcon } from '@fortawesome/svelte-fontawesome';
	import { faSquare } from '@fortawesome/free-regular-svg-icons';
	import { faSquareCheck } from '@fortawesome/free-solid-svg-icons';

	let {
		checked = $bindable(false),
		controlled = false,
		disabled = false,
		name,
		onchange,
		children
	}: {
		checked?: boolean;
		controlled?: boolean;
		disabled?: boolean;
		name?: string;
		onchange?: (event: Event & { currentTarget: HTMLInputElement }) => void;
		children: Snippet;
	} = $props();

	const icon = $derived(checked ? faSquareCheck : faSquare);

	function handleChange(event: Event & { currentTarget: HTMLInputElement }) {
		if (!controlled) {
			checked = event.currentTarget.checked;
		}
		onchange?.(event);
	}
</script>

<label class="fa-checkbox" class:fa-checkbox-disabled={disabled}>
	<input
		type="checkbox"
		class="fa-checkbox-native"
		{checked}
		{disabled}
		{name}
		value="on"
		onchange={handleChange}
	/>
	<span class="fa-checkbox-icon" aria-hidden="true">
		<FontAwesomeIcon {icon} fixedWidth />
	</span>
	<span class="fa-checkbox-content">
		{@render children()}
	</span>
</label>

<style>
	.fa-checkbox {
		display: flex;
		align-items: flex-start;
		gap: 0.65rem;
		padding: 0.55rem 0.5rem;
		margin: 0 -0.5rem;
		border-radius: 8px;
		cursor: pointer;
		transition:
			background 0.15s ease,
			color 0.15s ease;
	}

	.fa-checkbox:not(.fa-checkbox-disabled):hover {
		background: #d49b2c14;
	}

	.fa-checkbox-disabled {
		cursor: not-allowed;
		opacity: 0.55;
	}

	.fa-checkbox-native {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	.fa-checkbox-native:focus-visible + .fa-checkbox-icon {
		outline: 2px solid var(--gold-light);
		outline-offset: 3px;
		border-radius: 4px;
	}

	.fa-checkbox-icon {
		flex: 0 0 auto;
		margin-top: 0.1rem;
		font-size: 1.15rem;
		line-height: 1;
		color: #c9a227;
	}

	.fa-checkbox-native:checked + .fa-checkbox-icon {
		color: #e5a62d;
	}

	.fa-checkbox-content {
		flex: 1;
		min-width: 0;
		font-size: 0.95rem;
		line-height: 1.4;
		color: #f0e6d4;
	}

	.fa-checkbox-content :global(strong) {
		display: block;
		font-weight: 800;
		color: #f3d58c;
	}

	.fa-checkbox-content :global(small) {
		display: block;
		margin-top: 0.15rem;
		font-size: 0.82rem;
		font-weight: 500;
		color: #a89b88;
	}
</style>
