import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
	copyBundledDocumentIfMissing,
	configuredMarkdown,
	stripFrontmatter
} from './sync-product-docs.mjs';

describe('sync-product-docs configured frontmatter', () => {
	it('replaces invalid module YAML when the registry defines the document', () => {
		const brokenTelemetry = `---
title: Morelord Core: Usage and Error Reporting
description: Reporting consent
slug: morelord-core/telemetry
product: morelord-core
version: 0.9.4
---

# Usage`;

		const document = {
			title: 'Morelord Core: Usage and Error Reporting',
			description: 'Reporting consent, privacy, event coverage, and troubleshooting.',
			slug: 'morelord-core/telemetry',
			audience: 'game-master',
			version: '0.9.4',
			foundry: 14
		};

		const synced = configuredMarkdown(brokenTelemetry, { slug: 'morelord-core' }, document);
		expect(synced).toContain('title: "Morelord Core: Usage and Error Reporting"');
		expect(synced).toContain('version: "0.9.4"');
		expect(stripFrontmatter(synced)).toMatch(/^# Usage/);
	});
});
// Fixtures remain in the owning repository's ignored temporary directory.
it('preserves the released guide version over an older registry fallback', () => {
	const markdown = '---\nversion: 0.11.0\n---\n\n# Released guide';
	const result = configuredMarkdown(
		markdown,
		{ slug: 'morelord-core' },
		{
			title: 'Morelord Core: GM Product Guide',
			version: '0.10.3'
		}
	);
	expect(result).toContain('version: "0.11.0"');
});

describe('bundled documentation fallback', () => {
	function fixture() {
		const root = resolve('tmp');
		mkdirSync(root, { recursive: true });
		const directory = mkdtempSync(join(root, 'docs-fallback-'));
		const bundled = join(directory, 'bundled.md');
		const target = join(directory, 'released.md');
		writeFileSync(bundled, '# Old guide');
		return { bundled, target };
	}

	it('preserves the current repository guide instead of replacing it with a stale bundle', () => {
		const { bundled, target } = fixture();
		writeFileSync(target, '# Released guide 0.11.0');
		copyBundledDocumentIfMissing(bundled, target);
		expect(readFileSync(target, 'utf8')).toBe('# Released guide 0.11.0');
	});

	it('uses the bundled guide when the repository has no guide', () => {
		const { bundled, target } = fixture();
		copyBundledDocumentIfMissing(bundled, target);
		expect(readFileSync(target, 'utf8')).toBe('# Old guide');
	});
});
