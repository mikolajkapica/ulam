<script lang="ts">
  import { ChevronLeft } from "@lucide/svelte";
  import UserMenu from "./user-menu.svelte";

  type UserLike = {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };

  let {
    collectionPath,
    collectionName,
    user = null,
  } = $props<{
    collectionPath: string;
    collectionName: string;
    user?: UserLike | null;
  }>();
</script>

{#if collectionPath === ""}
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
        </div>
      </div>
    </div>
    <UserMenu {user} />
  </div>
{/if}
