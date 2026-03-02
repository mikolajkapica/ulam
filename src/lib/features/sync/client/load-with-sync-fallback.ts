export async function loadWithSyncFallback<T>(input: {
  lookup: () => Promise<T | null>;
  sync: () => Promise<void>;
  canSync: boolean;
  isStale?: () => boolean;
}) {
  const initial = await input.lookup();
  if (input.isStale?.()) {
    return null;
  }

  if (initial || !input.canSync) {
    return initial;
  }

  await input.sync();
  if (input.isStale?.()) {
    return null;
  }

  return input.lookup();
}
