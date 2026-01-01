<script lang="ts">
  import { cn } from "$lib/utils";
  import { ScrollArea } from "$lib/components/ui/scroll-area/index.js";
  import { ChevronLeft } from "@lucide/svelte";
  import { buttonVariants } from "$lib/components/ui/button/index.js";
  import { localDb } from "@/local-db";
  import { store } from "./store";

  const { sheetId } = $props<{ sheetId: string }>();

  const problems = await localDb.getProblemsBySheetId(sheetId);
</script>

<div class="flex flex-col h-full">
  <div class="p-2 border-b flex items-center gap-2">
    <a
      href="/"
      class={cn(
        buttonVariants({ variant: "ghost", size: "icon" }),
        "h-8 w-8 shrink-0",
      )}
    >
      <ChevronLeft class="h-4 w-4" />
    </a>
    <h2 class="font-semibold text-sm truncate">Problems</h2>
  </div>

  <ScrollArea class="flex-1">
    <div class="divide-y">
      {#each problems as p (p.id)}
        <button
          onclick={() => (store.selectedProblem = p)}
          class={cn(
            "w-full text-left p-4 hover:bg-accent/50",
            store.selectedProblem?.id === p.id && "bg-accent",
          )}
        >
          <p class="text-sm truncate">{p.statement}</p>
        </button>
      {/each}
    </div>
  </ScrollArea>
</div>
