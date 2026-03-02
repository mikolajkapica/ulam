import type Stripe from "stripe";

export const BILLING_PENDING_CHECKOUT_STATUS = "pending_checkout";
export const BILLING_CHECKOUT_COMPLETED_STATUS = "checkout_completed";

export type BillingWorkflowStatus =
  | typeof BILLING_PENDING_CHECKOUT_STATUS
  | typeof BILLING_CHECKOUT_COMPLETED_STATUS;

export type BillingSubscriptionStatus =
  | Stripe.Subscription.Status
  | BillingWorkflowStatus;

const ACTIVE_SUBSCRIPTION_STATUSES = new Set<string>([
  "active",
  "trialing",
  "past_due",
  "unpaid",
]);

const NON_ONGOING_SUBSCRIPTION_STATUSES = new Set<string>([
  "canceled",
  "incomplete_expired",
]);

export function isActiveSubscriptionStatus(
  status: string | null | undefined,
) {
  return status ? ACTIVE_SUBSCRIPTION_STATUSES.has(status) : false;
}

export function hasOngoingSubscriptionStatus(
  status: string | null | undefined,
) {
  return status ? !NON_ONGOING_SUBSCRIPTION_STATUSES.has(status) : false;
}
