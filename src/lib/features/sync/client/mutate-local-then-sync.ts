import {
  syncNow,
  updatePendingMutationCount,
} from "$lib/features/sync/client/runner";

export async function mutateLocalThenSync(input: {
  userId: string | null;
  mutate: (userId: string) => Promise<void>;
  sync?: (userId: string) => Promise<void>;
}) {
  if (!input.userId) {
    return;
  }

  await input.mutate(input.userId);
  await updatePendingMutationCount();

  if (input.sync) {
    await input.sync(input.userId);
    return;
  }

  await syncNow(input.userId);
}
