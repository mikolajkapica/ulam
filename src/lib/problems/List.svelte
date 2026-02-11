<script lang="ts">
  import { cn } from "$lib/utils";
  import { ScrollArea } from "$lib/components/ui/scroll-area";
  import { ChevronLeft } from "@lucide/svelte";
  import { buttonVariants } from "$lib/components/ui/button";
  import type { Problem } from "$lib/server/db/schema";

  const { problemId, problems, collectionSlug, sheetSlug } = $props<{
    problemId: string | undefined;
    problems: Problem[];
    collectionSlug: string | undefined;
    sheetSlug: string;
  }>();

  const href = $derived((id: string) => {
    if (collectionSlug) {
      return `/${collectionSlug}/${sheetSlug}/${id}`;
    }
    return `/${sheetSlug}/${id}`;
  });
</script>

<div class="flex flex-col h-full">
  <div class="p-2 border-b flex items-center gap-2">
    <button
      onclick={() => history.back()}
      class={cn(
        buttonVariants({ variant: "ghost", size: "icon" }),
        "h-8 w-8 shrink-0",
      )}
    >
      <ChevronLeft class="h-4 w-4" />
    </button>
    <h2 class="font-semibold text-sm truncate">Problems</h2>
  </div>

  <ScrollArea class="flex-1">
    <div class="divide-y">
      {#each problems as p (p.id)}
        <a
          href={href(p.id)}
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
