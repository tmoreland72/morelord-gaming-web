import { describe, expect, it, vi } from 'vitest';
import { load } from './+page.server';
import {
	listStripeSubscriptionsForAudit,
	type StripeAuditSubscription,
	type StripePlan
} from '$lib/server/stripe';

vi.mock('$env/dynamic/private', () => ({ env: { STRIPE_SECRET_KEY: 'test' } }));
vi.mock('$lib/server/stripe', () => ({
	getPlanFromPriceId: (priceId: string) =>
		['premium-monthly', 'premium-annual', 'champion-monthly', 'champion-annual'].find(
			(plan) => priceId === `price_${plan}`
		) ?? null,
	listStripeSubscriptionsForAudit: vi.fn()
}));

async function audit(
	plan: StripePlan,
	status = 'active',
	localStatus = status,
	keys: string[] = []
) {
	const stripe: StripeAuditSubscription = {
		id: 'sub_test',
		customerId: 'cus_test',
		customerName: null,
		customerEmail: null,
		priceId: `price_${plan}`,
		plan,
		productId: 'prod_test',
		productName: null,
		status,
		currentPeriodEnd: 1_800_000_000,
		cancelAtPeriodEnd: false,
		promotionCode: null,
		promotionCodeId: null,
		promotionCouponDeleted: false
	};
	vi.mocked(listStripeSubscriptionsForAudit).mockResolvedValue([stripe]);
	const local = {
		id: stripe.id,
		stripeSubscriptionId: stripe.id,
		stripeCustomerId: stripe.customerId,
		plan,
		priceId: stripe.priceId,
		status: localStatus,
		currentPeriodEnd: (stripe.currentPeriodEnd ?? 0) * 1000,
		cancelAtPeriodEnd: 0,
		updatedAt: 0,
		email: null,
		name: null
	};
	const db = {
		prepare: (sql: string) => ({
			all: async () => ({
				results: sql.includes('FROM subscriptions')
					? [local]
					: keys.map((lookupKey) => ({
							stripeCustomerId: stripe.customerId,
							lookupKey,
							displayName: null,
							updatedAt: 0
						}))
			})
		})
	};
	return await load({ platform: { env: { DB: db } } } as unknown as Parameters<typeof load>[0]);
}

describe('subscription audit', () => {
	it('accepts synchronized paid memberships without optional Stripe entitlements', async () => {
		const plans: StripePlan[] = [
			'premium-monthly',
			'premium-annual',
			'champion-monthly',
			'champion-annual'
		];
		for (const plan of plans) {
			for (const status of ['active', 'trialing', 'past_due']) {
				const result = await audit(plan, status);
				expect(result?.summary).toEqual({ total: 1, healthy: 1, warnings: 0, errors: 0 });
				expect(result?.records[0].issues).toEqual([]);
			}
		}
	});

	it('still reports a real Stripe/website status mismatch', async () => {
		const result = await audit('champion-annual', 'canceled', 'active');
		expect(result?.records[0].severity).toBe('error');
		expect(result?.records[0].issues).toContainEqual({
			severity: 'error',
			message: 'Website status active does not match Stripe status canceled.'
		});
	});

	it('flags a cancellation state mismatch when Stripe is scheduled but the website is not', async () => {
		const stripe = {
			id: 'sub_test',
			customerId: 'cus_test',
			customerName: null,
			customerEmail: null,
			priceId: 'price_premium-monthly',
			plan: 'premium-monthly' as const,
			productId: 'prod_test',
			productName: null,
			status: 'active',
			currentPeriodEnd: 1_800_000_000,
			cancelAtPeriodEnd: true,
			promotionCode: null,
			promotionCodeId: null,
			promotionCouponDeleted: false
		};
		vi.mocked(listStripeSubscriptionsForAudit).mockResolvedValue([stripe]);
		const db = {
			prepare: (sql: string) => ({
				all: async () => ({
					results: sql.includes('FROM subscriptions')
						? [
								{
									id: stripe.id,
									stripeSubscriptionId: stripe.id,
									stripeCustomerId: stripe.customerId,
									plan: 'premium-monthly',
									priceId: stripe.priceId,
									status: 'active',
									currentPeriodEnd: (stripe.currentPeriodEnd ?? 0) * 1000,
									cancelAtPeriodEnd: 0,
									updatedAt: 0,
									email: null,
									name: null
								}
							]
						: []
				})
			})
		};
		const result = await load({ platform: { env: { DB: db } } } as unknown as Parameters<
			typeof load
		>[0]);
		expect(result?.records[0].issues).toContainEqual({
			severity: 'warning',
			message: 'Cancellation-at-period-end state does not match Stripe.'
		});
	});

	it('accepts matching scheduled cancellation state', async () => {
		const stripe = {
			id: 'sub_test',
			customerId: 'cus_test',
			customerName: null,
			customerEmail: null,
			priceId: 'price_premium-monthly',
			plan: 'premium-monthly' as const,
			productId: 'prod_test',
			productName: null,
			status: 'active',
			currentPeriodEnd: 1_800_000_000,
			cancelAtPeriodEnd: true,
			promotionCode: null,
			promotionCodeId: null,
			promotionCouponDeleted: false
		};
		vi.mocked(listStripeSubscriptionsForAudit).mockResolvedValue([stripe]);
		const db = {
			prepare: (sql: string) => ({
				all: async () => ({
					results: sql.includes('FROM subscriptions')
						? [
								{
									id: stripe.id,
									stripeSubscriptionId: stripe.id,
									stripeCustomerId: stripe.customerId,
									plan: 'premium-monthly',
									priceId: stripe.priceId,
									status: 'active',
									currentPeriodEnd: (stripe.currentPeriodEnd ?? 0) * 1000,
									cancelAtPeriodEnd: 1,
									updatedAt: 0,
									email: null,
									name: null
								}
							]
						: []
				})
			})
		};
		const result = await load({ platform: { env: { DB: db } } } as unknown as Parameters<
			typeof load
		>[0]);
		expect(result?.records[0].severity).toBe('healthy');
	});

	it('displays additional customer grants without treating them as subscription mismatches', async () => {
		const result = await audit('premium-annual', 'active', 'active', ['champion-access']);
		expect(result?.records[0].severity).toBe('healthy');
		expect(result?.records[0].entitlements).toEqual([
			expect.objectContaining({ lookupKey: 'champion-access' })
		]);
	});
});
