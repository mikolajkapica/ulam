<script lang="ts">
  import { cn } from "$lib/utils";
  import { ScrollArea } from "$lib/components/ui/scroll-area";
  import { ChevronLeft } from "@lucide/svelte";
  import type { Problem } from "$lib/server/db/schema";
  import Button from "@/components/ui/button/button.svelte";

  const { problemId, problems, collectionSlug, sheetSlug } = $props<{
    problemId: string | undefined;
    problems: Problem[];
    collectionSlug: string | undefined;
    sheetSlug: string;
  }>();

  const problemUrl = $derived((id: string) =>
    collectionSlug
      ? `/${collectionSlug}/${sheetSlug}/${id}`
      : `/${sheetSlug}/${id}`,
  );
</script>

<div class="flex flex-col h-full">
  <!-- Navigation -->
  <div class="p-2 border-b flex items-center gap-2">
    <a href={collectionSlug ? `/${collectionSlug}` : "/"}>
      <Button variant="ghost" size="icon" class="h-8 w-8 shrink-0 md:hidden">
        <ChevronLeft class="h-4 w-4" />
        <h2 class="font-semibold text-sm truncate">Problems</h2>
      </Button>
    </a>
  </div>

  <ScrollArea class="flex-1">
    <div class="divide-y">
      {#each problems as p (p.id)}
        <a
          href={problemUrl(p.id)}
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
