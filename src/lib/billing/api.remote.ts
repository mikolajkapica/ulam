import { getRequestEvent, query } from "$app/server";
import { redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { isMissingSubscriptionTableError } from "$lib/server/billing";
import { getDb, schema } from "$lib/server/db";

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

  let subscription: typeof schema.subscriptions.$inferSelect | null = null;
  try {
    subscription =
      (await db.query.subscriptions.findFirst({
        where: eq(schema.subscriptions.userId, userId),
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
