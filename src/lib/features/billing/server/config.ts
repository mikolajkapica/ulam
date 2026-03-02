import { env } from "$env/dynamic/private";
import { error } from "@sveltejs/kit";

const BILLING_APP_RETURN_PATH = "/app";

function readRequiredBillingEnv(name: keyof typeof env): string {
  const value = env[name];

  if (typeof value !== "string" || value.length === 0) {
    throw error(500, `Missing ${name}`);
  }

  return value;
}

function readOptionalBillingEnv(name: keyof typeof env): string | null {
  const value = env[name];
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function getStripeSecretKey(): string {
  return readRequiredBillingEnv("STRIPE_SECRET_KEY");
}

export function getStripeSubscriptionPriceId(): string {
  return readRequiredBillingEnv("STRIPE_SUBSCRIPTION_PRICE_ID");
}

export function getStripeWebhookSecret(): string {
  return readRequiredBillingEnv("STRIPE_WEBHOOK_SECRET");
}

export function getStripePortalConfigurationId(): string | null {
  return readOptionalBillingEnv("STRIPE_BILLING_PORTAL_CONFIGURATION_ID");
}

export function buildBillingReturnUrl(origin: string): string {
  return new URL(BILLING_APP_RETURN_PATH, origin).toString();
}

export function buildCheckoutUrls(origin: string) {
  const successUrl = new URL(BILLING_APP_RETURN_PATH, origin);
  successUrl.searchParams.set("billing", "success");

  const cancelUrl = new URL(BILLING_APP_RETURN_PATH, origin);
  cancelUrl.searchParams.set("billing", "canceled");

  return {
    successUrl: successUrl.toString(),
    cancelUrl: cancelUrl.toString(),
  };
}
