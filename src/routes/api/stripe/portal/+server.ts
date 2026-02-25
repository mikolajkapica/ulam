import { eq } from "drizzle-orm";
import { error, json } from "@sveltejs/kit";
import { env } from "$env/dynamic/private";
import type { RequestHandler } from "./$types";
import { getDb, schema } from "$lib/server/db";
import { isMissingSubscriptionTableError } from "$lib/server/billing";
import { createStripeClient } from "$lib/server/stripe";

function getAuthenticatedUserId(locals: App.Locals) {
  const userId = locals.user?.id;
  if (typeof userId !== "string") {
    throw error(401, "Authentication required");
  }

  return userId;
}

export const POST: RequestHandler = async ({ locals, url }) => {
  const userId = getAuthenticatedUserId(locals);
  const db = getDb();
  const stripe = createStripeClient();

  let subscription: typeof schema.subscriptions.$inferSelect | null = null;
  try {
    subscription =
      (await db.query.subscriptions.findFirst({
        where: eq(schema.subscriptions.userId, userId),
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
    return json(
      { error: "No Stripe customer found. Start a subscription first." },
      { status: 409 },
    );
  }

  const portalConfigurationId =
    typeof env.STRIPE_BILLING_PORTAL_CONFIGURATION_ID === "string" &&
    env.STRIPE_BILLING_PORTAL_CONFIGURATION_ID.length > 0
      ? env.STRIPE_BILLING_PORTAL_CONFIGURATION_ID
      : null;
  const returnUrl = new URL("/app", url.origin).toString();

  const portalSession = await stripe.billingPortal.sessions.create({
    customer: subscription.stripeCustomerId,
    return_url: returnUrl,
    ...(portalConfigurationId
      ? { configuration: portalConfigurationId }
      : undefined),
  });

  return json({ url: portalSession.url });
};
