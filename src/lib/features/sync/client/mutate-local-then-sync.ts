import { updatePendingCount } from "$lib/features/sync/client/repository";
import {
  notifyLocalChange,
  setPendingCount,
} from "$lib/features/sync/client/state.svelte";

export async function mutateLocalThenSync(input: {
  userId: string | null;
  mutate: (userId: string) => Promise<void>;
  sync: (userId: string) => Promise<void>;
}) {
  if (!input.userId) {
    return;
  }

  await input.mutate(input.userId);
  setPendingCount(await updatePendingCount(input.userId));
  notifyLocalChange();
  await input.sync(input.userId);
}
