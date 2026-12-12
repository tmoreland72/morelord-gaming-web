import { getPlanFromPriceId, type StripePlan } from '$lib/server/stripe';
import { subscriptionScheduledToCancel } from '$lib/server/stripe-cancel-state';

export { subscriptionScheduledToCancel } from '$lib/server/stripe-cancel-state';

function timestampMs(value: unknown): Date | null {
	return typeof value === 'number' ? new Date(value * 1000) : null;
}

export function currentPeriodEndFromStripeObject(object: Record<string, unknown>): Date | null {
	const items = object.items as { data?: Array<Record<string, unknown>> } | undefined;
	const itemEnds = (items?.data ?? [])
		.map((item) => (typeof item.current_period_end === 'number' ? item.current_period_end : null))
		.filter((value): value is number => value !== null);
	if (itemEnds.length) return timestampMs(Math.max(...itemEnds));
	return timestampMs(object.current_period_end);
}

export type StripeSubscriptionUpsertInput = {
	subscriptionId: string;
	customerId: string;
	status: string;
	plan: StripePlan | null;
	priceId: string | null;
	currentPeriodEnd: Date | null;
	cancelAtPeriodEnd: boolean;
	deleted: boolean;
};

function stringValue(value: unknown): string | null {
	return typeof value === 'string' ? value : null;
}

export function upsertInputFromStripeWebhookObject(
	object: Record<string, unknown>,
	deleted: boolean
): StripeSubscriptionUpsertInput | null {
	const subscriptionId = stringValue(object.id);
	const customerId = stringValue(object.customer);
	if (!subscriptionId || !customerId) return null;

	const items = object.items as { data?: Array<{ price?: { id?: string } }> } | undefined;
	const priceId = items?.data?.[0]?.price?.id ?? null;
	const cancelAt =
		typeof object.cancel_at === 'number'
			? object.cancel_at
			: object.cancel_at === null
				? null
				: undefined;

	return {
		subscriptionId,
		customerId,
		status: stringValue(object.status) ?? 'unknown',
		plan: getPlanFromPriceId(priceId),
		priceId,
		currentPeriodEnd: currentPeriodEndFromStripeObject(object),
		cancelAtPeriodEnd: subscriptionScheduledToCancel({
			cancel_at_period_end:
				typeof object.cancel_at_period_end === 'boolean' ? object.cancel_at_period_end : false,
			cancel_at: cancelAt
		}),
		deleted
	};
}

export function upsertInputFromAuditSubscription(input: {
	id: string;
	customerId: string;
	status: string;
	priceId: string | null;
	currentPeriodEnd: number | null;
	cancelAtPeriodEnd: boolean;
}): StripeSubscriptionUpsertInput {
	return {
		subscriptionId: input.id,
		customerId: input.customerId,
		status: input.status,
		plan: getPlanFromPriceId(input.priceId),
		priceId: input.priceId,
		currentPeriodEnd: input.currentPeriodEnd ? new Date(input.currentPeriodEnd * 1000) : null,
		cancelAtPeriodEnd: input.cancelAtPeriodEnd,
		deleted: ['canceled', 'incomplete_expired'].includes(input.status)
	};
}
