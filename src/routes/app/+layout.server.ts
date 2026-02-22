import { redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { getDb, schema } from "$lib/server/db";
import { isMissingSubscriptionTableError } from "$lib/server/billing";

export const load = async ({ locals }: { locals: App.Locals }) => {
  if (!locals.session) {
    throw redirect(302, "/auth");
  }

  const userId = typeof locals.user?.id === "string" ? locals.user.id : null;
  let subscription: typeof schema.subscriptions.$inferSelect | null = null;
  if (userId) {
    try {
      subscription =
        (await getDb().query.subscriptions.findFirst({
          where: eq(schema.subscriptions.userId, userId),
        })) ?? null;
    } catch (err) {
      if (!isMissingSubscriptionTableError(err)) {
        throw err;
      }
    }
  }

  const activeStatuses = new Set(["active", "trialing", "past_due", "unpaid"]);
  const isActiveSubscription = subscription
    ? activeStatuses.has(subscription.status)
    : false;

  return {
    session: locals.session,
    user: locals.user ?? null,
    billing: {
      status: subscription?.status ?? null,
      currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
      isActiveSubscription,
    },
  };
};
