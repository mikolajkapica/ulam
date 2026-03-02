import { eq } from "drizzle-orm";
import { getDb, schema } from "$lib/server/db";
import { throwIfBillingNotInitialized } from "$lib/features/billing/server/billing-errors";
import type { BillingSubscriptionStatus } from "$lib/features/billing/server/subscription-status";

export type SubscriptionRow = typeof schema.subscription.$inferSelect;

export type UpsertSubscriptionInput = {
  userId: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  stripePriceId: string | null;
  status: BillingSubscriptionStatus;
  currentPeriodEnd: number | null;
  cancelAtPeriodEnd: boolean;
};

type SubscriptionLookup =
  | { type: "userId"; value: string }
  | { type: "stripeSubscriptionId"; value: string }
  | { type: "stripeCustomerId"; value: string };

async function findByLookup(lookup: SubscriptionLookup) {
  const db = getDb();
  const where =
    lookup.type === "userId"
      ? eq(schema.subscription.userId, lookup.value)
      : lookup.type === "stripeSubscriptionId"
        ? eq(schema.subscription.stripeSubscriptionId, lookup.value)
        : eq(schema.subscription.stripeCustomerId, lookup.value);

  return (await db.query.subscription.findFirst({ where })) ?? null;
}

export async function getSubscriptionByUserId(
  userId: string,
  options: { allowMissingTable?: boolean } = {},
): Promise<SubscriptionRow | null> {
  try {
    return await findByLookup({
      type: "userId",
      value: userId,
    });
  } catch (err) {
    throwIfBillingNotInitialized(err, {
      allowMissingTable: options.allowMissingTable,
    });
    return null;
  }
}

export async function getSubscriptionByUserIdSafe(userId: string) {
  return getSubscriptionByUserId(userId, {
    allowMissingTable: true,
  });
}

async function findExistingForUpsert(input: UpsertSubscriptionInput) {
  if (input.userId) {
    const byUserId = await findByLookup({
      type: "userId",
      value: input.userId,
    });
    if (byUserId) {
      return byUserId;
    }
  }

  if (input.stripeSubscriptionId) {
    const bySubscription = await findByLookup({
      type: "stripeSubscriptionId",
      value: input.stripeSubscriptionId,
    });
    if (bySubscription) {
      return bySubscription;
    }
  }

  if (input.stripeCustomerId) {
    const byCustomer = await findByLookup({
      type: "stripeCustomerId",
      value: input.stripeCustomerId,
    });
    if (byCustomer) {
      return byCustomer;
    }
  }

  return null;
}

export async function upsertSubscription(
  input: UpsertSubscriptionInput,
  options: { allowMissingTable?: boolean } = {},
) {
  try {
    const db = getDb();
    const existing = await findExistingForUpsert(input);
    const now = Date.now();

    if (!existing) {
      if (!input.userId || !input.stripeCustomerId) {
        return;
      }

      await db.insert(schema.subscription).values({
        id: crypto.randomUUID(),
        userId: input.userId,
        stripeCustomerId: input.stripeCustomerId,
        stripeSubscriptionId: input.stripeSubscriptionId,
        stripePriceId: input.stripePriceId,
        status: input.status,
        currentPeriodEnd: input.currentPeriodEnd,
        cancelAtPeriodEnd: input.cancelAtPeriodEnd,
        createdAt: now,
        updatedAt: now,
      });

      return;
    }

    await db
      .update(schema.subscription)
      .set({
        stripeCustomerId:
          input.stripeCustomerId ?? existing.stripeCustomerId,
        stripeSubscriptionId:
          input.stripeSubscriptionId ?? existing.stripeSubscriptionId,
        stripePriceId: input.stripePriceId ?? existing.stripePriceId,
        status: input.status,
        currentPeriodEnd: input.currentPeriodEnd,
        cancelAtPeriodEnd: input.cancelAtPeriodEnd,
        updatedAt: now,
      })
      .where(eq(schema.subscription.id, existing.id));
  } catch (err) {
    throwIfBillingNotInitialized(err, {
      allowMissingTable: options.allowMissingTable,
    });
  }
}

export async function upsertSubscriptionSafe(input: UpsertSubscriptionInput) {
  return upsertSubscription(input, {
    allowMissingTable: true,
  });
}
