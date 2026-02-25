import { error } from "@sveltejs/kit";
import { env } from "$env/dynamic/private";
import Stripe from "stripe";

const STRIPE_API_VERSION: Stripe.LatestApiVersion = "2026-01-28.clover";

export function createStripeClient() {
  const secretKey = env.STRIPE_SECRET_KEY;
  if (typeof secretKey !== "string" || secretKey.length === 0) {
    throw error(500, "Missing STRIPE_SECRET_KEY");
  }

  return new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
}
