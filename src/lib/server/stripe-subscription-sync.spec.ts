import { describe, expect, it } from 'vitest';
import { subscriptionScheduledToCancel } from './stripe-cancel-state';
import {
	upsertInputFromAuditSubscription,
	upsertInputFromStripeWebhookObject
} from './stripe-subscription-sync';

describe('subscriptionScheduledToCancel', () => {
	it('treats cancel_at_period_end as scheduled cancellation', () => {
		expect(subscriptionScheduledToCancel({ cancel_at_period_end: true, cancel_at: null })).toBe(
			true
		);
	});

	it('treats cancel_at as scheduled cancellation when cancel_at_period_end is false', () => {
		expect(
			subscriptionScheduledToCancel({ cancel_at_period_end: false, cancel_at: 1_800_000_000 })
		).toBe(true);
	});

	it('clears scheduled cancellation when both fields are unset', () => {
		expect(subscriptionScheduledToCancel({ cancel_at_period_end: false, cancel_at: null })).toBe(
			false
		);
	});
});

describe('upsertInputFromStripeWebhookObject', () => {
	const base = {
		id: 'sub_test',
		customer: 'cus_test',
		status: 'active',
		items: { data: [{ price: { id: 'price_premium-monthly' }, current_period_end: 1_800_000_000 }] }
	};

	it('records flexible portal cancellation using cancel_at', () => {
		const input = upsertInputFromStripeWebhookObject(
			{ ...base, cancel_at_period_end: false, cancel_at: 1_800_000_000 },
			false
		);
		expect(input?.cancelAtPeriodEnd).toBe(true);
	});

	it('clears scheduled cancellation on reactivation', () => {
		const input = upsertInputFromStripeWebhookObject(
			{ ...base, cancel_at_period_end: false, cancel_at: null },
			false
		);
		expect(input?.cancelAtPeriodEnd).toBe(false);
	});
});

describe('upsertInputFromAuditSubscription', () => {
	it('preserves scheduled cancellation from audit listings', () => {
		const input = upsertInputFromAuditSubscription({
			id: 'sub_test',
			customerId: 'cus_test',
			status: 'active',
			priceId: 'price_premium-monthly',
			currentPeriodEnd: 1_800_000_000,
			cancelAtPeriodEnd: true
		});
		expect(input.cancelAtPeriodEnd).toBe(true);
	});
});
