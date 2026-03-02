import Stripe from "stripe";
import { getStripeSecretKey } from "$lib/features/billing/server/config";

const STRIPE_API_VERSION: Stripe.LatestApiVersion = "2026-01-28.clover";

export function createStripeClient() {
  const secretKey = getStripeSecretKey();

  return new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
}
