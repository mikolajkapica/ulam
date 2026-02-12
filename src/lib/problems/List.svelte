<script lang="ts">
  import { cn } from "$lib/utils";
  import { ScrollArea } from "$lib/components/ui/scroll-area";
  import type { Problem } from "$lib/server/db/schema";

  const { problemId, problems, collectionSlug, sheetSlug } = $props<{
    problemId: string | undefined;
    problems: Problem[];
    collectionSlug: string | undefined;
    sheetSlug: string;
  }>();

  const problemUrl = $derived((id: string) =>
    collectionSlug
      ? `/c-${collectionSlug}/s-${sheetSlug}/${id}`
      : `/s-${sheetSlug}/${id}`,
  );
</script>

<div class="flex flex-col h-full">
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
