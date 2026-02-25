import { eq } from "drizzle-orm";
import { error, json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { getDb, schema } from "$lib/server/db";
import { isMissingSubscriptionTableError } from "$lib/server/billing";
import {
  createStripeClient,
  getAppBaseUrl,
  getStripeBillingPortalConfigurationId,
} from "$lib/server/stripe";

function getAuthenticatedUserId(locals: App.Locals) {
  const userId = locals.user?.id;
  if (typeof userId !== "string") {
    throw error(401, "Authentication required");
  }

  return userId;
}

export const POST: RequestHandler = async ({ locals, platform, url }) => {
  const userId = getAuthenticatedUserId(locals);
  const db = getDb();
  const stripe = createStripeClient(platform?.env);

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

  const portalConfigurationId = getStripeBillingPortalConfigurationId(
    platform?.env,
  );
  const returnUrl = new URL(
    "/app",
    getAppBaseUrl(url, platform?.env),
  ).toString();

  const portalSession = await stripe.billingPortal.sessions.create({
    customer: subscription.stripeCustomerId,
    return_url: returnUrl,
    ...(portalConfigurationId
      ? { configuration: portalConfigurationId }
      : undefined),
  });

  return json({ url: portalSession.url });
};
