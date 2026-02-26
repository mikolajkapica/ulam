<script lang="ts">
  import { ChevronLeft } from "@lucide/svelte";
  import UserMenu from "$lib/features/account/components/user-menu.svelte";

  type UserLike = {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };

  let {
    isRootPath,
    collectionPath,
    collectionName,
    sheetCount,
    user = null,
  } = $props<{
    isRootPath: boolean;
    collectionPath: string;
    collectionName: string;
    sheetCount: number;
    user?: UserLike | null;
  }>();
</script>

{#if isRootPath}
  <div class="flex items-center justify-between gap-4">
    <div class="min-w-0">
      <h1 class="text-3xl font-bold tracking-tight">Ulam</h1>
    </div>
    <UserMenu {user} />
  </div>
{:else}
  <div class="flex items-center justify-between gap-4">
    <div class="min-w-0">
      <div class="flex items-center gap-3">
        <a
          href="/app/{collectionPath.split('/').slice(0, -1).join('/')}"
          class="flex items-center justify-center w-10 h-10 rounded-lg bg-card border hover:bg-accent/50 transition-colors"
        >
          <ChevronLeft class="w-5 h-5" />
        </a>
        <div>
          <h1 class="text-2xl font-bold tracking-tight">
            {collectionName}
          </h1>
          <p class="text-sm text-muted-foreground">
            {sheetCount} sheet{sheetCount !== 1 ? "s" : ""}
          </p>
        </div>
      </div>
    </div>
    <UserMenu {user} />
  </div>
{/if}
