import { eq } from "drizzle-orm";
import Stripe from "stripe";
import { getDb, schema } from "$lib/server/db";
import { isMissingSubscriptionTableError } from "$lib/features/billing/server/billing";

type SubscriptionUpsert = {
  userId: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  stripePriceId: string | null;
  status: string;
  currentPeriodEnd: number | null;
  cancelAtPeriodEnd: boolean;
};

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

export function redactSecret(secret: string) {
  if (secret.length <= 10) {
    return `len=${secret.length}`;
  }

  return `${secret.slice(0, 6)}...${secret.slice(-4)} (len=${secret.length})`;
}

export function getSignatureDebugInfo(signature: string | null) {
  if (!signature) {
    return {
      present: false,
      length: 0,
      timestamp: null as string | null,
      v1Count: 0,
      preview: null as string | null,
    };
  }

  const parts = signature.split(",");
  const timestampPart = parts.find((part) => part.startsWith("t="));
  const v1Count = parts.filter((part) => part.startsWith("v1=")).length;

  return {
    present: true,
    length: signature.length,
    timestamp: timestampPart?.slice(2) ?? null,
    v1Count,
    preview: signature.slice(0, 20),
  };
}

export function getPayloadDebugInfo(payload: string) {
  try {
    const parsed = JSON.parse(payload) as {
      id?: string;
      type?: string;
      livemode?: boolean;
      created?: number;
    };

    return {
      bytes: payload.length,
      parseOk: true,
      eventId: typeof parsed.id === "string" ? parsed.id : null,
      eventType: typeof parsed.type === "string" ? parsed.type : null,
      livemode: typeof parsed.livemode === "boolean" ? parsed.livemode : null,
      created: typeof parsed.created === "number" ? parsed.created : null,
    };
  } catch {
    return {
      bytes: payload.length,
      parseOk: false,
      eventId: null,
      eventType: null,
      livemode: null,
      created: null,
    };
  }
}

async function upsertSubscription(data: SubscriptionUpsert) {
  try {
    const db = getDb();
    let existing: typeof schema.subscription.$inferSelect | undefined;

    if (data.userId) {
      existing = await db.query.subscription.findFirst({
        where: eq(schema.subscription.userId, data.userId),
      });
    }

    if (!existing && data.stripeSubscriptionId) {
      existing = await db.query.subscription.findFirst({
        where: eq(
          schema.subscription.stripeSubscriptionId,
          data.stripeSubscriptionId,
        ),
      });
    }

    if (!existing && data.stripeCustomerId) {
      existing = await db.query.subscription.findFirst({
        where: eq(schema.subscription.stripeCustomerId, data.stripeCustomerId),
      });
    }

    const now = Date.now();
    if (!existing) {
      if (!data.userId || !data.stripeCustomerId) {
        return;
      }

      await db.insert(schema.subscription).values({
        id: crypto.randomUUID(),
        userId: data.userId,
        stripeCustomerId: data.stripeCustomerId,
        stripeSubscriptionId: data.stripeSubscriptionId,
        stripePriceId: data.stripePriceId,
        status: data.status,
        currentPeriodEnd: data.currentPeriodEnd,
        cancelAtPeriodEnd: data.cancelAtPeriodEnd,
        createdAt: now,
        updatedAt: now,
      });
      return;
    }

    await db
      .update(schema.subscription)
      .set({
        stripeCustomerId: data.stripeCustomerId ?? existing.stripeCustomerId,
        stripeSubscriptionId:
          data.stripeSubscriptionId ?? existing.stripeSubscriptionId,
        stripePriceId: data.stripePriceId ?? existing.stripePriceId,
        status: data.status,
        currentPeriodEnd: data.currentPeriodEnd,
        cancelAtPeriodEnd: data.cancelAtPeriodEnd,
        updatedAt: now,
      })
      .where(eq(schema.subscription.id, existing.id));
  } catch (err) {
    if (isMissingSubscriptionTableError(err)) {
      return;
    }
    throw err;
  }
}

async function syncFromStripeSubscription(
  subscription: Stripe.Subscription,
  userId: string | null,
) {
  const stripeCustomerId = getIdFromExpandable(subscription.customer);
  const stripePriceId = subscription.items.data[0]?.price?.id ?? null;
  const currentPeriodEnd =
    subscription.items.data[0]?.current_period_end ?? null;
  await upsertSubscription({
    userId,
    stripeCustomerId,
    stripeSubscriptionId: subscription.id,
    stripePriceId,
    status: subscription.status,
    currentPeriodEnd: toTimestampMs(currentPeriodEnd),
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
  });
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
        await upsertSubscription({
          userId,
          stripeCustomerId: getIdFromExpandable(session.customer),
          stripeSubscriptionId: null,
          stripePriceId: null,
          status: "checkout_completed",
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
