import Stripe from "stripe";
import { upsertSubscription } from "$lib/features/billing/server/subscription-repository";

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
  const stripeCustomerId = getIdFromExpandable(subscription.customer);
  const stripePriceId = subscription.items.data[0]?.price?.id ?? null;
  const currentPeriodEnd =
    subscription.items.data[0]?.current_period_end ?? null;

  await upsertSubscription(
    {
      userId,
      stripeCustomerId,
      stripeSubscriptionId: subscription.id,
      stripePriceId,
      status: subscription.status,
      currentPeriodEnd: toTimestampMs(currentPeriodEnd),
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    },
    { allowMissingTable: true },
  );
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
        await upsertSubscription(
          {
            userId,
            stripeCustomerId: getIdFromExpandable(session.customer),
            stripeSubscriptionId: null,
            stripePriceId: null,
            status: "checkout_completed",
            currentPeriodEnd: null,
            cancelAtPeriodEnd: false,
          },
          { allowMissingTable: true },
        );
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
