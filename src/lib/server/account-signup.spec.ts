import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { Miniflare } from 'miniflare';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { env } = vi.hoisted(() => ({
	env: { BETTER_AUTH_SECRET: 'account-signup-test-secret-32ch', RESEND_API_KEY: 're_test' }
}));
vi.mock('$env/dynamic/private', () => ({ env }));
vi.mock('$app/server', () => ({ getRequestEvent: () => undefined }));

import { createAuth } from './auth';
import { afterUserEmailVerified } from './account-signup';

const ORIGIN = 'http://localhost:5173';
const resendCalls: Array<{ path: string; body: unknown }> = [];
const realFetch = globalThis.fetch;

let sqlite: DatabaseSync;
let mockDb: D1Database;
let worker: Miniflare;
let d1: D1Database;

function runSqlMigrations(target: { exec: (sql: string) => void }) {
	for (const file of [
		'0000_initial.sql',
		'0029_newsletter_subscribers.sql',
		'0030_user_signup_email.sql'
	]) {
		target.exec(readFileSync(`migrations/${file}`, 'utf8'));
	}
}

function insertUser(input: {
	id: string;
	email: string;
	name: string;
	newsletterOptIn?: boolean;
	welcomeEmailSentAt?: number | null;
	emailVerified?: boolean;
}) {
	sqlite
		.prepare(
			`INSERT INTO user (
				id, name, email, email_verified, newsletter_opt_in, welcome_email_sent_at, created_at, updated_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
		)
		.run(
			input.id,
			input.name,
			input.email,
			input.emailVerified ? 1 : 0,
			input.newsletterOptIn ? 1 : 0,
			input.welcomeEmailSentAt ?? null,
			1,
			1
		);
}

function mockResend() {
	globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
		if (url.includes('api.resend.com')) {
			const body = init?.body ? JSON.parse(String(init.body)) : {};
			resendCalls.push({ path: url, body });
			if (url.endsWith('/contacts')) return Response.json({ id: 'contact_test' });
			return Response.json({ id: 'email_test' });
		}
		return realFetch(input, init);
	}) as typeof fetch;
}

function createMockDb(sqliteDb: DatabaseSync): D1Database {
	const prepare = (sql: string) => {
		let values: SQLInputValue[] = [];
		return {
			bind(...args: SQLInputValue[]) {
				values = args;
				return this;
			},
			async first<T>() {
				return (sqliteDb.prepare(sql).get(...values) as T | undefined) ?? null;
			},
			async run() {
				const result = sqliteDb.prepare(sql).run(...values);
				return { meta: { changes: Number(result.changes) } };
			},
			async all<T>() {
				return { results: sqliteDb.prepare(sql).all(...values) as T[] };
			}
		};
	};
	return {
		prepare,
		batch: async (statements: ReturnType<typeof prepare>[]) =>
			Promise.all(statements.map((statement) => statement.run()))
	} as unknown as D1Database;
}

beforeAll(async () => {
	worker = new Miniflare({
		modules: true,
		script: 'export default { fetch() { return new Response("ok"); } }',
		compatibilityDate: '2026-08-01',
		d1Databases: ['DB']
	});
	d1 = (await worker.getD1Database('DB')) as unknown as D1Database;
	for (const statement of readFileSync('migrations/0000_initial.sql', 'utf8').split(';')) {
		if (statement.trim()) await d1.prepare(statement).run();
	}
	for (const statement of readFileSync('migrations/0029_newsletter_subscribers.sql', 'utf8').split(
		';'
	)) {
		if (statement.trim()) await d1.prepare(statement).run();
	}
	for (const statement of readFileSync('migrations/0030_user_signup_email.sql', 'utf8').split(
		';'
	)) {
		if (statement.trim()) await d1.prepare(statement).run();
	}
});

beforeEach(() => {
	resendCalls.length = 0;
	mockResend();
	sqlite = new DatabaseSync(':memory:');
	sqlite.exec('PRAGMA foreign_keys = ON');
	runSqlMigrations(sqlite);
	mockDb = createMockDb(sqlite);
});

afterEach(() => {
	sqlite.close();
	globalThis.fetch = realFetch;
});

afterAll(async () => {
	await worker?.dispose();
});

describe('email sign-up and verification', () => {
	it('defaults newsletter opt-in to checked in the sign-up form component state', async () => {
		const source = readFileSync('src/routes/signup/+page.svelte', 'utf8');
		expect(source).toContain('let newsletterOptIn = $state(true)');
	});

	it('persists newsletter opt-in on sign-up and applies it after verification only when opted in', async () => {
		const auth = createAuth(d1, ORIGIN);
		const signup = await auth.handler(
			new Request(`${ORIGIN}/api/auth/sign-up/email`, {
				method: 'POST',
				headers: { origin: ORIGIN, 'content-type': 'application/json' },
				body: JSON.stringify({
					name: 'Pat',
					email: 'pat@example.com',
					password: 'password123',
					newsletterOptIn: true
				})
			})
		);
		expect(signup.status).toBe(200);
		const row = await d1
			.prepare('SELECT newsletter_opt_in AS optedIn FROM user WHERE email = ?')
			.bind('pat@example.com')
			.first<{ optedIn: number }>();
		expect(row?.optedIn).toBe(1);
		expect(resendCalls.some((call) => String(call.path).includes('/emails'))).toBe(true);

		const optedOut = await auth.handler(
			new Request(`${ORIGIN}/api/auth/sign-up/email`, {
				method: 'POST',
				headers: { origin: ORIGIN, 'content-type': 'application/json' },
				body: JSON.stringify({
					name: 'Sam',
					email: 'sam@example.com',
					password: 'password123',
					newsletterOptIn: false
				})
			})
		);
		expect(optedOut.status).toBe(200);

		insertUser({ id: 'u1', email: 'opt@example.com', name: 'Opt In', newsletterOptIn: true });
		resendCalls.length = 0;
		await afterUserEmailVerified(
			mockDb,
			{ env: { DB: mockDb } } as App.Platform,
			{ id: 'u1', email: 'opt@example.com', name: 'Opt In', emailVerified: true } as never
		);
		expect(resendCalls.filter((call) => String(call.path).includes('/contacts'))).toHaveLength(1);
		expect(resendCalls.filter((call) => String(call.path).includes('/emails'))).toHaveLength(1);
		const subscriber = sqlite
			.prepare('SELECT email FROM newsletter_subscribers WHERE email = ?')
			.get('opt@example.com');
		expect(subscriber).toBeTruthy();

		insertUser({ id: 'u2', email: 'out@example.com', name: 'Opt Out', newsletterOptIn: false });
		resendCalls.length = 0;
		await afterUserEmailVerified(
			mockDb,
			{ env: { DB: mockDb } } as App.Platform,
			{ id: 'u2', email: 'out@example.com', name: 'Opt Out', emailVerified: true } as never
		);
		expect(resendCalls.filter((call) => String(call.path).includes('/contacts'))).toHaveLength(0);
		expect(resendCalls.filter((call) => String(call.path).includes('/emails'))).toHaveLength(1);
	});

	it('sends welcome email once and skips duplicate sends on repeat verification handling', async () => {
		insertUser({ id: 'u3', email: 'once@example.com', name: 'Once', newsletterOptIn: false });
		const platform = { env: { DB: mockDb } } as App.Platform;
		const user = {
			id: 'u3',
			email: 'once@example.com',
			name: 'Once',
			emailVerified: true
		} as never;

		await afterUserEmailVerified(mockDb, platform, user);
		const sentAt = sqlite
			.prepare('SELECT welcome_email_sent_at AS sentAt FROM user WHERE id = ?')
			.get('u3') as { sentAt: number };
		expect(sentAt.sentAt).toBeGreaterThan(0);

		resendCalls.length = 0;
		await afterUserEmailVerified(mockDb, platform, user);
		expect(resendCalls.filter((call) => String(call.path).includes('/emails'))).toHaveLength(0);
	});

	it('verifies email through Better Auth and triggers welcome email for credential signups', async () => {
		const auth = createAuth(d1, ORIGIN);
		await auth.handler(
			new Request(`${ORIGIN}/api/auth/sign-up/email`, {
				method: 'POST',
				headers: { origin: ORIGIN, 'content-type': 'application/json' },
				body: JSON.stringify({
					name: 'Verify Me',
					email: 'verify@example.com',
					password: 'password123',
					newsletterOptIn: true
				})
			})
		);
		const verifyUrl = resendCalls
			.map((call) => (call.body as { html?: string }).html ?? '')
			.join(' ')
			.match(/https?:\/\/[^"' ]+\/api\/auth\/verify-email\?[^"']+/)?.[0];
		expect(verifyUrl).toBeTruthy();
		resendCalls.length = 0;

		const verify = await auth.handler(new Request(verifyUrl!, { headers: { origin: ORIGIN } }));
		expect([200, 302]).toContain(verify.status);

		expect(
			resendCalls.filter((call) => String(call.path).includes('/emails')).length
		).toBeGreaterThan(0);
		const verified = await d1
			.prepare(
				'SELECT email_verified AS emailVerified, welcome_email_sent_at AS welcomeSent FROM user WHERE email = ?'
			)
			.bind('verify@example.com')
			.first<{ emailVerified: number; welcomeSent: number }>();
		expect(verified?.emailVerified).toBe(1);
		expect(verified?.welcomeSent).toBeGreaterThan(0);

		resendCalls.length = 0;
		const repeat = await auth.handler(new Request(verifyUrl!, { headers: { origin: ORIGIN } }));
		expect([200, 302]).toContain(repeat.status);
		expect(resendCalls.filter((call) => String(call.path).includes('/emails'))).toHaveLength(0);
	});
});
