const ACTIVE_SUBSCRIPTION_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
  "unpaid",
]);

const NON_ONGOING_SUBSCRIPTION_STATUSES = new Set([
  "canceled",
  "incomplete_expired",
]);

export function isActiveSubscriptionStatus(status: string | null | undefined) {
  return status ? ACTIVE_SUBSCRIPTION_STATUSES.has(status) : false;
}

export function hasOngoingSubscriptionStatus(
  status: string | null | undefined,
) {
  return status ? !NON_ONGOING_SUBSCRIPTION_STATUSES.has(status) : false;
}
