import * as v from "valibot";
import { command, getRequestEvent, query } from "$app/server";
import { error } from "@sveltejs/kit";
import { env } from "$env/dynamic/private";
import { eq } from "drizzle-orm";
import { getDb, schema } from "$lib/server/db";
import { isMissingSubscriptionTableError } from "$lib/server/stripe/billing";
import { createStripeClient } from "$lib/server/stripe";
import { redirect } from "@sveltejs/kit";

const DEFAULT_BILLING = {
  status: null,
  currentPeriodEnd: null,
  isActiveSubscription: false,
};

const ACTIVE_SUBSCRIPTION_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
  "unpaid",
]);

function getAuthenticatedUserIdOrRedirect() {
  const event = getRequestEvent();

  if (!event.locals.session) {
    throw redirect(302, "/auth");
  }

  const userId =
    typeof event.locals.user?.id === "string" ? event.locals.user.id : null;

  if (!userId) {
    throw redirect(302, "/auth");
  }

  return userId;
}

export const getBillingSummary = query(async () => {
  const userId = getAuthenticatedUserIdOrRedirect();
  const db = getDb();

  let subscription: typeof schema.subscription.$inferSelect | null = null;
  try {
    subscription =
      (await db.query.subscription.findFirst({
        where: eq(schema.subscription.userId, userId),
      })) ?? null;
  } catch (error) {
    if (!isMissingSubscriptionTableError(error)) {
      throw error;
    }
  }

  const isActiveSubscription = subscription
    ? ACTIVE_SUBSCRIPTION_STATUSES.has(subscription.status)
    : false;

  return {
    ...DEFAULT_BILLING,
    status: subscription?.status ?? null,
    currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
    isActiveSubscription,
  };
});

function getAuthenticatedUserOrThrow() {
  const event = getRequestEvent();
  const user = event.locals.user;

  if (!user || typeof user.id !== "string" || typeof user.email !== "string") {
    throw error(401, "Authentication required");
  }

  return {
    id: user.id,
    email: user.email,
    name: typeof user.name === "string" ? user.name : null,
    origin: event.url.origin,
  };
}

function hasOngoingSubscription(status: string | null | undefined) {
  return (
    status != null && status !== "canceled" && status !== "incomplete_expired"
  );
}

export const createStripeCheckoutSession = command(v.object({}), async () => {
  const user = getAuthenticatedUserOrThrow();
  const db = getDb();
  const stripe = createStripeClient();
  const priceId = env.STRIPE_SUBSCRIPTION_PRICE_ID;

  if (typeof priceId !== "string" || priceId.length === 0) {
    throw error(500, "Missing STRIPE_SUBSCRIPTION_PRICE_ID");
  }

  let existing: typeof schema.subscription.$inferSelect | null = null;
  try {
    existing =
      (await db.query.subscription.findFirst({
        where: eq(schema.subscription.userId, user.id),
      })) ?? null;
  } catch (err) {
    if (isMissingSubscriptionTableError(err)) {
      throw error(
        503,
        "Billing is not initialized. Run the latest migrations.",
      );
    }
    throw err;
  }

  if (hasOngoingSubscription(existing?.status)) {
    throw error(
      409,
      "Subscription already exists. Open the billing portal to manage it.",
    );
  }

  const customerId =
    existing?.stripeCustomerId ??
    (
      await stripe.customers.create({
        email: user.email,
        name: user.name ?? undefined,
        metadata: {
          userId: user.id,
        },
      })
    ).id;

  const successUrl = new URL("/app", user.origin);
  successUrl.searchParams.set("billing", "success");

  const cancelUrl = new URL("/app", user.origin);
  cancelUrl.searchParams.set("billing", "canceled");

  const checkoutSession = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    client_reference_id: user.id,
    success_url: successUrl.toString(),
    cancel_url: cancelUrl.toString(),
    allow_promotion_codes: true,
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    metadata: {
      userId: user.id,
    },
    subscription_data: {
      metadata: {
        userId: user.id,
      },
    },
  });

  if (!checkoutSession.url) {
    throw error(500, "Unable to create Stripe Checkout session");
  }

  const now = Date.now();
  try {
    if (existing) {
      await db
        .update(schema.subscription)
        .set({
          stripeCustomerId: customerId,
          stripePriceId: priceId,
          status: "pending_checkout",
          updatedAt: now,
        })
        .where(eq(schema.subscription.id, existing.id));
    } else {
      await db.insert(schema.subscription).values({
        id: crypto.randomUUID(),
        userId: user.id,
        stripeCustomerId: customerId,
        stripePriceId: priceId,
        status: "pending_checkout",
        cancelAtPeriodEnd: false,
        createdAt: now,
        updatedAt: now,
      });
    }
  } catch (err) {
    if (isMissingSubscriptionTableError(err)) {
      throw error(
        503,
        "Billing is not initialized. Run the latest migrations.",
      );
    }
    throw err;
  }

  return { url: checkoutSession.url };
});

export const createStripePortalSession = command(v.object({}), async () => {
  const { id: userId, origin } = getAuthenticatedUserOrThrow();
  const db = getDb();
  const stripe = createStripeClient();

  let subscription: typeof schema.subscription.$inferSelect | null = null;
  try {
    subscription =
      (await db.query.subscription.findFirst({
        where: eq(schema.subscription.userId, userId),
      })) ?? null;
  } catch (err) {
    if (isMissingSubscriptionTableError(err)) {
      throw error(
        503,
        "Billing is not initialized. Run the latest migrations.",
      );
    }
    throw err;
  }

  if (!subscription?.stripeCustomerId) {
    throw error(409, "No Stripe customer found. Start a subscription first.");
  }

  const portalConfigurationId =
    typeof env.STRIPE_BILLING_PORTAL_CONFIGURATION_ID === "string" &&
    env.STRIPE_BILLING_PORTAL_CONFIGURATION_ID.length > 0
      ? env.STRIPE_BILLING_PORTAL_CONFIGURATION_ID
      : null;
  const returnUrl = new URL("/app", origin).toString();

  const portalSession = await stripe.billingPortal.sessions.create({
    customer: subscription.stripeCustomerId,
    return_url: returnUrl,
    ...(portalConfigurationId
      ? { configuration: portalConfigurationId }
      : undefined),
  });

  return { url: portalSession.url };
});
