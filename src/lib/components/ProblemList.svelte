<script lang="ts">
  import { cn } from "$lib/utils";
  import { ScrollArea } from "$lib/components/ui/scroll-area/index.js";
  import { problemStore } from "$lib/problems.svelte";
</script>

<ScrollArea>
  <div class="divide-y">
    {#each problemStore.problems as p (p.id)}
      <button
        onclick={() => (problemStore.selectedId = p.id)}
        class={cn(
          "w-full text-left p-4 hover:bg-accent/50",
          problemStore.selectedId === p.id && "bg-accent",
        )}
      >
        <p class="text-sm truncate">{p.statement}</p>
      </button>
    {/each}
  </div>
</ScrollArea>
