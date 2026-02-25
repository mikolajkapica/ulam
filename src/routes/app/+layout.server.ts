import { redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { ensureRootCollectionForUser, getDb, schema } from "$lib/server/db";
import { isMissingSubscriptionTableError } from "$lib/server/billing";

const DEFAULT_SETTINGS = {
  themeMode: "system" as const,
  colorTheme: "neutral" as const,
  font: "instrument-sans" as const,
  defaultInputMode: "text" as const,
  defaultHighlighting: "text" as const,
};

const DEFAULT_BILLING = {
  status: null,
  currentPeriodEnd: null,
  isActiveSubscription: false,
};

export const load = async ({ locals }: { locals: App.Locals }) => {
  if (!locals.session) {
    throw redirect(302, "/auth");
  }

  const userId = typeof locals.user?.id === "string" ? locals.user.id : null;
  if (!userId) {
    throw redirect(302, "/auth");
  }

  const rootCollectionId = await ensureRootCollectionForUser(userId);

  const db = getDb();
  const userSettings = await db
    .select()
    .from(schema.userSettings)
    .where(eq(schema.userSettings.userId, userId))
    .get();

  const settings = userSettings ?? DEFAULT_SETTINGS;

  let subscription: typeof schema.subscriptions.$inferSelect | null = null;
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

  const activeStatuses = new Set(["active", "trialing", "past_due", "unpaid"]);
  const isActiveSubscription = subscription
    ? activeStatuses.has(subscription.status)
    : false;

  return {
    session: locals.session,
    user: locals.user ?? null,
    rootCollectionId,
    settings,
    billing: {
      ...DEFAULT_BILLING,
      status: subscription?.status ?? null,
      currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
      isActiveSubscription,
    },
  };
};
