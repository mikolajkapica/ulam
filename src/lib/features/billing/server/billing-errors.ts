import { error } from "@sveltejs/kit";

export const BILLING_NOT_INITIALIZED_MESSAGE =
  "Billing is not initialized. Run the latest migrations.";

export function isMissingSubscriptionTableError(err: unknown) {
  if (!(err instanceof Error)) {
    return false;
  }

  return err.message.includes("no such table: subscription");
}

export function throwIfBillingNotInitialized(
  err: unknown,
  options: { allowMissingTable?: boolean } = {},
) {
  if (!isMissingSubscriptionTableError(err)) {
    throw err;
  }

  if (options.allowMissingTable) {
    return;
  }

  throw error(503, BILLING_NOT_INITIALIZED_MESSAGE);
}
