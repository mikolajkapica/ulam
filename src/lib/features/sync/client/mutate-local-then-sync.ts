export async function mutateLocalThenSync(input: {
  userId: string | null;
  mutate: (userId: string) => Promise<void>;
  sync: (userId: string) => Promise<void>;
}) {
  if (!input.userId) {
    return;
  }

  await input.mutate(input.userId);
  await input.sync(input.userId);
}
