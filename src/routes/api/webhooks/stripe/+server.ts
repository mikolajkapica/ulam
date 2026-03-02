import type { RequestHandler } from "./$types";
import { json, error } from "@sveltejs/kit";
import { env } from "$env/dynamic/private";
import Stripe from "stripe";
import { createStripeClient } from "$lib/features/billing/server/stripe";
import {
  getPayloadDebugInfo,
  getSignatureDebugInfo,
  redactSecret,
} from "$lib/features/billing/server/webhook-debug";
import {
  processWebhookEvent,
} from "$lib/features/billing/server/webhook";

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

  await processWebhookEvent(event, stripe);

  return json({ received: true });
};
