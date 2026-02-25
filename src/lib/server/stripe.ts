import { error } from "@sveltejs/kit";
import Stripe from "stripe";

const STRIPE_API_VERSION: Stripe.LatestApiVersion = "2026-01-28.clover";

type RuntimeEnv = NonNullable<App.Platform["env"]>;

function readEnv(
  runtimeEnv: App.Platform["env"] | undefined,
  key: keyof RuntimeEnv,
) {
  const platformValue = runtimeEnv?.[key];
  if (typeof platformValue === "string" && platformValue.length > 0) {
    return platformValue;
  }

  const processValue = process.env[key];
  if (typeof processValue === "string" && processValue.length > 0) {
    return processValue;
  }

  return null;
}

function getStripeSecretKeyOrThrow(runtimeEnv?: App.Platform["env"]) {
  const secretKey = readEnv(runtimeEnv, "STRIPE_SECRET_KEY");
  if (!secretKey) {
    throw error(500, "Missing STRIPE_SECRET_KEY");
  }

  return secretKey;
}

export function getStripeWebhookSecretOrThrow(
  runtimeEnv?: App.Platform["env"],
) {
  const webhookSecret = readEnv(runtimeEnv, "STRIPE_WEBHOOK_SECRET");
  if (!webhookSecret) {
    throw error(500, "Missing STRIPE_WEBHOOK_SECRET");
  }

  return webhookSecret;
}

export function getStripeSubscriptionPriceIdOrThrow(
  runtimeEnv?: App.Platform["env"],
) {
  const priceId = readEnv(runtimeEnv, "STRIPE_SUBSCRIPTION_PRICE_ID");
  if (!priceId) {
    throw error(500, "Missing STRIPE_SUBSCRIPTION_PRICE_ID");
  }

  return priceId;
}

export function getStripeBillingPortalConfigurationId(
  runtimeEnv?: App.Platform["env"],
) {
  return readEnv(runtimeEnv, "STRIPE_BILLING_PORTAL_CONFIGURATION_ID");
}

export function getAppBaseUrl(
  requestUrl: URL,
  runtimeEnv?: App.Platform["env"],
) {
  const explicitBaseUrl = readEnv(runtimeEnv, "BETTER_AUTH_URL");
  return explicitBaseUrl ?? requestUrl.origin;
}

export function createStripeClient(runtimeEnv?: App.Platform["env"]) {
  return new Stripe(getStripeSecretKeyOrThrow(runtimeEnv), {
    apiVersion: STRIPE_API_VERSION,
  });
}
