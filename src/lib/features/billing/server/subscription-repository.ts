import { eq } from "drizzle-orm";
import { getDb, schema } from "$lib/server/db";
import { throwIfBillingNotInitialized } from "$lib/features/billing/server/billing-errors";

export type SubscriptionRow = typeof schema.subscription.$inferSelect;

export type UpsertSubscriptionInput = {
  userId: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  stripePriceId: string | null;
  status: string;
  currentPeriodEnd: number | null;
  cancelAtPeriodEnd: boolean;
};

async function findByUserId(userId: string) {
  const db = getDb();
  return (
    (await db.query.subscription.findFirst({
      where: eq(schema.subscription.userId, userId),
    })) ?? null
  );
}

async function findByStripeSubscriptionId(stripeSubscriptionId: string) {
  const db = getDb();
  return (
    (await db.query.subscription.findFirst({
      where: eq(schema.subscription.stripeSubscriptionId, stripeSubscriptionId),
    })) ?? null
  );
}

async function findByStripeCustomerId(stripeCustomerId: string) {
  const db = getDb();
  return (
    (await db.query.subscription.findFirst({
      where: eq(schema.subscription.stripeCustomerId, stripeCustomerId),
    })) ?? null
  );
}

export async function getSubscriptionByUserId(
  userId: string,
  options: { allowMissingTable?: boolean } = {},
): Promise<SubscriptionRow | null> {
  try {
    return await findByUserId(userId);
  } catch (err) {
    throwIfBillingNotInitialized(err, {
      allowMissingTable: options.allowMissingTable,
    });
    return null;
  }
}

async function findExistingForUpsert(input: UpsertSubscriptionInput) {
  if (input.userId) {
    const byUserId = await findByUserId(input.userId);
    if (byUserId) {
      return byUserId;
    }
  }

  if (input.stripeSubscriptionId) {
    const bySubscription = await findByStripeSubscriptionId(
      input.stripeSubscriptionId,
    );
    if (bySubscription) {
      return bySubscription;
    }
  }

  if (input.stripeCustomerId) {
    const byCustomer = await findByStripeCustomerId(input.stripeCustomerId);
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
