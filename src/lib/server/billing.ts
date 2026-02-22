export function isMissingSubscriptionTableError(err: unknown) {
  if (!(err instanceof Error)) {
    return false;
  }

  return err.message.includes("no such table: subscription");
}
