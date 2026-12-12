import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '$lib/server/db';
import { activeEntitlements } from '$lib/server/db/schema';
import { upsertStripeSubscription } from '$lib/server/billing';
import { eq } from 'drizzle-orm';
import {
	listActiveEntitlements,
	retrieveEntitlementFeature,
	verifyStripeWebhook,
	type StripeActiveEntitlement
} from '$lib/server/stripe';
import { syncDiscordRolesForStripeCustomer } from '$lib/server/discord';
import { upsertInputFromStripeWebhookObject } from '$lib/server/stripe-subscription-sync';

type StripeEvent = { id: string; type: string; data: { object: Record<string, unknown> } };

function stringValue(value: unknown): string | null {
	return typeof value === 'string' ? value : null;
}

function summaryEntitlements(object: Record<string, unknown>): StripeActiveEntitlement[] {
	const summary = object.active_entitlements as { data?: StripeActiveEntitlement[] } | undefined;
	return summary?.data ?? [];
}

async function replaceEntitlements(
	db: ReturnType<typeof getDb>,
	customerId: string,
	entitlements: StripeActiveEntitlement[]
): Promise<void> {
	await db.delete(activeEntitlements).where(eq(activeEntitlements.stripeCustomerId, customerId));

	const featureNames = new Map<string, string>();
	for (const entitlement of entitlements) {
		if (!entitlement.lookup_key) continue;

		const featureId =
			typeof entitlement.feature === 'string'
				? entitlement.feature
				: (entitlement.feature?.id ?? null);
		let displayName =
			typeof entitlement.feature === 'object' && entitlement.feature?.name
				? entitlement.feature.name
				: null;

		if (!displayName && featureId) {
			displayName = featureNames.get(featureId) ?? null;
			if (!displayName) {
				try {
					const feature = await retrieveEntitlementFeature(featureId);
					displayName = feature.name;
					featureNames.set(featureId, feature.name);
				} catch (cause) {
					console.warn(`Could not retrieve Stripe feature ${featureId}.`, cause);
				}
			}
		}

		await db.insert(activeEntitlements).values({
			id: entitlement.id || crypto.randomUUID(),
			stripeCustomerId: customerId,
			lookupKey: entitlement.lookup_key,
			displayName,
			stripeFeatureId: featureId
		});
	}
}

export const POST: RequestHandler = async ({ request, platform }) => {
	if (!platform?.env?.DB) return json({ error: 'D1 unavailable' }, { status: 500 });
	const signature = request.headers.get('stripe-signature');
	if (!signature) return json({ error: 'Missing Stripe-Signature' }, { status: 400 });
	const rawBody = await request.text();

	try {
		await verifyStripeWebhook(rawBody, signature);
	} catch (cause) {
		return json(
			{ error: cause instanceof Error ? cause.message : 'Invalid webhook' },
			{ status: 400 }
		);
	}

	let event: StripeEvent;
	try {
		event = JSON.parse(rawBody) as StripeEvent;
	} catch {
		return json({ error: 'Invalid JSON payload' }, { status: 400 });
	}

	const db = getDb(platform.env.DB);
	const claimed = await platform.env.DB.prepare(
		`INSERT OR IGNORE INTO webhook_events (id, provider, event_type, processed_at)
		VALUES (?1, 'stripe', ?2, ?3)`
	)
		.bind(event.id, event.type, Date.now())
		.run();
	if (!(claimed.meta.changes ?? 0)) return json({ received: true, duplicate: true });

	const object = event.data.object;
	let discordSyncCustomerId: string | null = null;
	try {
		if (event.type.startsWith('customer.subscription.')) {
			const upsertInput = upsertInputFromStripeWebhookObject(
				object,
				event.type === 'customer.subscription.deleted'
			);
			if (upsertInput) {
				discordSyncCustomerId = upsertInput.customerId;
				await upsertStripeSubscription(platform.env.DB, upsertInput);
			}
		}

		if (event.type === 'entitlements.active_entitlement_summary.updated') {
			const customerId = stringValue(object.customer);
			if (customerId) {
				discordSyncCustomerId = customerId;
				let entitlements = summaryEntitlements(object);
				try {
					entitlements = await listActiveEntitlements(customerId);
				} catch (cause) {
					console.warn(
						'Could not retrieve the full Stripe entitlement list; using webhook summary.',
						cause
					);
				}
				await replaceEntitlements(db, customerId, entitlements);
			}
		}

		if (discordSyncCustomerId) {
			try {
				await syncDiscordRolesForStripeCustomer(platform.env.DB, discordSyncCustomerId);
			} catch (cause) {
				console.error('Automatic Discord role synchronization failed after Stripe update.', cause);
			}
		}

		return json({ received: true });
	} catch (cause) {
		console.error(`Stripe webhook ${event.id} failed`, cause);
		await platform.env.DB.prepare('DELETE FROM webhook_events WHERE id = ?1').bind(event.id).run();
		return json({ error: 'Webhook processing failed' }, { status: 500 });
	}
};
