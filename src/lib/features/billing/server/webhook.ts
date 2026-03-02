import Stripe from "stripe";
import {
  upsertSubscriptionSafe,
  type UpsertSubscriptionInput,
} from "$lib/features/billing/server/subscription-repository";
import { BILLING_CHECKOUT_COMPLETED_STATUS } from "$lib/features/billing/server/subscription-status";

function getIdFromExpandable(
  value: string | { id: string } | null | undefined,
) {
  if (!value) {
    return null;
  }

  return typeof value === "string" ? value : value.id;
}

function toTimestampMs(unixSeconds: number | null | undefined) {
  if (typeof unixSeconds !== "number") {
    return null;
  }

  return unixSeconds * 1000;
}

function getUserIdFromSession(session: Stripe.Checkout.Session) {
  const fromClientReference = session.client_reference_id;
  if (
    typeof fromClientReference === "string" &&
    fromClientReference.length > 0
  ) {
    return fromClientReference;
  }

  const fromMetadata = session.metadata?.userId;
  if (typeof fromMetadata === "string" && fromMetadata.length > 0) {
    return fromMetadata;
  }

  return null;
}

function getUserIdFromSubscription(subscription: Stripe.Subscription) {
  const fromMetadata = subscription.metadata?.userId;
  if (typeof fromMetadata === "string" && fromMetadata.length > 0) {
    return fromMetadata;
  }

  return null;
}

async function syncFromStripeSubscription(
  subscription: Stripe.Subscription,
  userId: string | null,
) {
  await upsertSubscriptionSafe(
    mapSubscriptionToUpsertInput({
      subscription,
      userId,
    }),
  );
}

function mapSubscriptionToUpsertInput(input: {
  subscription: Stripe.Subscription;
  userId: string | null;
}): UpsertSubscriptionInput {
  const stripePriceId = input.subscription.items.data[0]?.price?.id ?? null;
  const currentPeriodEnd =
    input.subscription.items.data[0]?.current_period_end ?? null;

  return {
    userId: input.userId,
    stripeCustomerId: getIdFromExpandable(input.subscription.customer),
    stripeSubscriptionId: input.subscription.id,
    stripePriceId,
    status: input.subscription.status,
    currentPeriodEnd: toTimestampMs(currentPeriodEnd),
    cancelAtPeriodEnd: input.subscription.cancel_at_period_end,
  };
}

export async function processWebhookEvent(event: Stripe.Event, stripe: Stripe) {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.mode !== "subscription") {
        break;
      }

      const userId = getUserIdFromSession(session);
      const stripeSubscriptionId =
        typeof session.subscription === "string" ? session.subscription : null;

      if (!stripeSubscriptionId) {
        await upsertSubscriptionSafe({
          userId,
          stripeCustomerId: getIdFromExpandable(session.customer),
          stripeSubscriptionId: null,
          stripePriceId: null,
          status: BILLING_CHECKOUT_COMPLETED_STATUS,
          currentPeriodEnd: null,
          cancelAtPeriodEnd: false,
        });
        break;
      }

      const subscription =
        await stripe.subscriptions.retrieve(stripeSubscriptionId);
      await syncFromStripeSubscription(subscription, userId);
      break;
    }

    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      await syncFromStripeSubscription(
        subscription,
        getUserIdFromSubscription(subscription),
      );
      break;
    }

    default:
      break;
  }
}
