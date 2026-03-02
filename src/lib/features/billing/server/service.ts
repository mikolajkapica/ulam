import { env } from "$env/dynamic/private";
import { error } from "@sveltejs/kit";
import { createStripeClient } from "$lib/features/billing/server/stripe";
import {
  getSubscriptionByUserId,
  upsertSubscription,
} from "$lib/features/billing/server/subscription-repository";
import {
  hasOngoingSubscriptionStatus,
  isActiveSubscriptionStatus,
} from "$lib/features/billing/server/subscription-status";

type BillingAuthUser = {
  id: string;
  email: string;
  name: string | null;
  origin: string;
};

const DEFAULT_BILLING = {
  status: null,
  currentPeriodEnd: null,
  isActiveSubscription: false,
};

function getStripePriceId() {
  const priceId = env.STRIPE_SUBSCRIPTION_PRICE_ID;

  if (typeof priceId !== "string" || priceId.length === 0) {
    throw error(500, "Missing STRIPE_SUBSCRIPTION_PRICE_ID");
  }

  return priceId;
}

function buildCheckoutUrls(origin: string) {
  const successUrl = new URL("/app", origin);
  successUrl.searchParams.set("billing", "success");

  const cancelUrl = new URL("/app", origin);
  cancelUrl.searchParams.set("billing", "canceled");

  return {
    successUrl: successUrl.toString(),
    cancelUrl: cancelUrl.toString(),
  };
}

async function resolveStripeCustomerId(input: {
  existingStripeCustomerId: string | null;
  user: BillingAuthUser;
}) {
  if (input.existingStripeCustomerId) {
    return input.existingStripeCustomerId;
  }

  const stripe = createStripeClient();
  const customer = await stripe.customers.create({
    email: input.user.email,
    name: input.user.name ?? undefined,
    metadata: {
      userId: input.user.id,
    },
  });

  return customer.id;
}

export async function getBillingSummaryForUser(userId: string) {
  const subscription = await getSubscriptionByUserId(userId, {
    allowMissingTable: true,
  });

  return {
    ...DEFAULT_BILLING,
    status: subscription?.status ?? null,
    currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
    isActiveSubscription: isActiveSubscriptionStatus(subscription?.status),
  };
}

export async function createStripeCheckoutSessionForUser(
  user: BillingAuthUser,
) {
  const existing = await getSubscriptionByUserId(user.id);
  if (hasOngoingSubscriptionStatus(existing?.status)) {
    throw error(
      409,
      "Subscription already exists. Open the billing portal to manage it.",
    );
  }

  const stripe = createStripeClient();
  const priceId = getStripePriceId();
  const customerId = await resolveStripeCustomerId({
    existingStripeCustomerId: existing?.stripeCustomerId ?? null,
    user,
  });

  const checkoutUrls = buildCheckoutUrls(user.origin);

  const checkoutSession = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    client_reference_id: user.id,
    success_url: checkoutUrls.successUrl,
    cancel_url: checkoutUrls.cancelUrl,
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

  await upsertSubscription({
    userId: user.id,
    stripeCustomerId: customerId,
    stripeSubscriptionId: existing?.stripeSubscriptionId ?? null,
    stripePriceId: priceId,
    status: "pending_checkout",
    currentPeriodEnd: existing?.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: existing?.cancelAtPeriodEnd ?? false,
  });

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
