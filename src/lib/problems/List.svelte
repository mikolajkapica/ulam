<script lang="ts">
  import { cn } from "$lib/utils";
  import { ScrollArea } from "$lib/components/ui/scroll-area";
  import { ChevronLeft } from "@lucide/svelte";
  import { buttonVariants } from "$lib/components/ui/button";
  import type { Problem } from "$lib/server/db/schema";
  import { invalidateAll } from "$app/navigation";

  const { sheetId, problemId, collectionName, problems } = $props<{
    sheetId: string;
    problemId: string | undefined;
    collectionName: string | null;
    problems: Problem[];
  }>();

  // Navigate back to collection if sheet is in one, otherwise to home
  const backHref = $derived(
    collectionName ? `/collection/${encodeURIComponent(collectionName)}` : "/",
  );
</script>

<div class="flex flex-col h-full">
  <div class="p-2 border-b flex items-center gap-2">
    <a
      href={backHref}
      onclick={invalidateAll}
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
        <a
          href="/{sheetId}/{p.id}"
          class={cn(
            "block w-full text-left p-4 hover:bg-accent/50",
            problemId === p.id && "bg-accent",
          )}
        >
          <p class="text-sm truncate">{p.statement}</p>
        </a>
      {/each}
    </div>
  </ScrollArea>
</div>
