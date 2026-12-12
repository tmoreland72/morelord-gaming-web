/** Stripe flexible billing can schedule cancellation via `cancel_at` without `cancel_at_period_end`. */
export function subscriptionScheduledToCancel(input: {
	cancel_at_period_end?: boolean | null;
	cancel_at?: number | null;
}): boolean {
	return Boolean(input.cancel_at_period_end || input.cancel_at);
}
