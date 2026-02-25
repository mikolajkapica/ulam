import { eq } from "drizzle-orm";
import { json, error } from "@sveltejs/kit";
import { env } from "$env/dynamic/private";
import Stripe from "stripe";
import type { RequestHandler } from "./$types";
import { getDb, schema } from "$lib/server/db";
import { isMissingSubscriptionTableError } from "$lib/server/billing";
import { createStripeClient } from "$lib/server/stripe";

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

function redactSecret(secret: string) {
  if (secret.length <= 10) {
    return `len=${secret.length}`;
  }

  return `${secret.slice(0, 6)}...${secret.slice(-4)} (len=${secret.length})`;
}

function getSignatureDebugInfo(signature: string | null) {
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

function getPayloadDebugInfo(payload: string) {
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
    let existing: typeof schema.subscriptions.$inferSelect | undefined;

    if (data.userId) {
      existing = await db.query.subscriptions.findFirst({
        where: eq(schema.subscriptions.userId, data.userId),
      });
    }

    if (!existing && data.stripeSubscriptionId) {
      existing = await db.query.subscriptions.findFirst({
        where: eq(
          schema.subscriptions.stripeSubscriptionId,
          data.stripeSubscriptionId,
        ),
      });
    }

    if (!existing && data.stripeCustomerId) {
      existing = await db.query.subscriptions.findFirst({
        where: eq(schema.subscriptions.stripeCustomerId, data.stripeCustomerId),
      });
    }

    const now = Date.now();
    if (!existing) {
      if (!data.userId || !data.stripeCustomerId) {
        return;
      }

      await db.insert(schema.subscriptions).values({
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
      .update(schema.subscriptions)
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
      .where(eq(schema.subscriptions.id, existing.id));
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

export const POST: RequestHandler = async ({ request }) => {
  const debugEnabled = true;
  const signature = request.headers.get("stripe-signature");

  if (debugEnabled) {
    console.info("[stripe-webhook] request_received", {
      url: request.url,
      signature: getSignatureDebugInfo(signature),
    });
  }

  if (!signature) {
    return json({ error: "Missing stripe-signature header." }, { status: 400 });
  }

  const stripe = createStripeClient();
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET;
  if (typeof webhookSecret !== "string" || webhookSecret.length === 0) {
    throw error(500, "Missing STRIPE_WEBHOOK_SECRET");
  }
  const payload = await request.text();

  if (debugEnabled) {
    console.info("[stripe-webhook] verification_input", {
      payload: getPayloadDebugInfo(payload),
      webhookSecret: redactSecret(webhookSecret),
    });
  }

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      payload,
      signature,
      webhookSecret,
    );
  } catch (err) {
    if (debugEnabled) {
      console.error("[stripe-webhook] signature_verification_failed", {
        reason: err instanceof Error ? err.message : String(err),
        signature: getSignatureDebugInfo(signature),
        webhookSecret: redactSecret(webhookSecret),
        payload: getPayloadDebugInfo(payload),
      });
    }
    return json(
      { error: "Invalid Stripe webhook signature." },
      { status: 400 },
    );
  }

  if (debugEnabled) {
    console.info("[stripe-webhook] signature_verified", {
      eventId: event.id,
      eventType: event.type,
      livemode: event.livemode,
    });
  }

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

  return json({ received: true });
};
