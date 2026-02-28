import { env } from "$env/dynamic/private";
import { error } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { getDb, schema } from "$lib/server";
import { createStripeClient } from "$lib/server/stripe";

export function isMissingSubscriptionTableError(err: unknown) {
  if (!(err instanceof Error)) {
    return false;
  }

  return err.message.includes("no such table: subscription");
}

const BILLING_NOT_INITIALIZED_MESSAGE =
  "Billing is not initialized. Run the latest migrations.";

const ACTIVE_SUBSCRIPTION_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
  "unpaid",
]);

const DEFAULT_BILLING = {
  status: null,
  currentPeriodEnd: null,
  isActiveSubscription: false,
};

type SubscriptionRow = typeof schema.subscription.$inferSelect;

type BillingAuthUser = {
  id: string;
  email: string;
  name: string | null;
  origin: string;
};

function hasOngoingSubscription(status: string | null | undefined) {
  return (
    status != null && status !== "canceled" && status !== "incomplete_expired"
  );
}

async function getSubscriptionByUserId(
  userId: string,
  options?: { allowMissingTable?: boolean },
): Promise<SubscriptionRow | null> {
  const db = getDb();

  try {
    return (
      (await db.query.subscription.findFirst({
        where: eq(schema.subscription.userId, userId),
      })) ?? null
    );
  } catch (err) {
    if (isMissingSubscriptionTableError(err)) {
      if (options?.allowMissingTable) {
        return null;
      }

      throw error(503, BILLING_NOT_INITIALIZED_MESSAGE);
    }

    throw err;
  }
}

export async function getBillingSummaryForUser(userId: string) {
  const subscription = await getSubscriptionByUserId(userId, {
    allowMissingTable: true,
  });

  const isActiveSubscription = subscription
    ? ACTIVE_SUBSCRIPTION_STATUSES.has(subscription.status)
    : false;

  return {
    ...DEFAULT_BILLING,
    status: subscription?.status ?? null,
    currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
    isActiveSubscription,
  };
}

export async function createStripeCheckoutSessionForUser(
  user: BillingAuthUser,
) {
  const db = getDb();
  const stripe = createStripeClient();
  const priceId = env.STRIPE_SUBSCRIPTION_PRICE_ID;

  if (typeof priceId !== "string" || priceId.length === 0) {
    throw error(500, "Missing STRIPE_SUBSCRIPTION_PRICE_ID");
  }

  const existing = await getSubscriptionByUserId(user.id);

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
      throw error(503, BILLING_NOT_INITIALIZED_MESSAGE);
    }
    throw err;
  }

  return { url: checkoutSession.url };
}

export async function createStripePortalSessionForUser(user: BillingAuthUser) {
  const stripe = createStripeClient();
  const subscription = await getSubscriptionByUserId(user.id);

  if (!subscription?.stripeCustomerId) {
    throw error(409, "No Stripe customer found. Start a subscription first.");
  }

  const portalConfigurationId =
    typeof env.STRIPE_BILLING_PORTAL_CONFIGURATION_ID === "string" &&
    env.STRIPE_BILLING_PORTAL_CONFIGURATION_ID.length > 0
      ? env.STRIPE_BILLING_PORTAL_CONFIGURATION_ID
      : null;
  const returnUrl = new URL("/app", user.origin).toString();

  const portalSession = await stripe.billingPortal.sessions.create({
    customer: subscription.stripeCustomerId,
    return_url: returnUrl,
    ...(portalConfigurationId
      ? { configuration: portalConfigurationId }
      : undefined),
  });

  return { url: portalSession.url };
}
