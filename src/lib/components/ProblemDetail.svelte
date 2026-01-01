<script lang="ts">
  import { marked } from "marked";
  import { LoaderCircle } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Textarea } from "$lib/components/ui/textarea/index.js";
  import { ScrollArea } from "$lib/components/ui/scroll-area/index.js";
  import { stateStore } from "$lib/state.svelte";

  let problem = $derived(stateStore.selectedProblem);
</script>

{#if problem}
  <ScrollArea class="h-full">
    <div class="p-4 space-y-4">
      {@html marked(problem.statement)}

      <Textarea
        bind:value={problem.userSolution}
        placeholder="Your solution..."
        class="min-h-37.5 font-mono"
      />

      <Button
        onclick={() => {
          if (problem.userSolution && !stateStore.isChecking) {
            stateStore.checkAnswer(problem.userSolution);
          }
        }}
        disabled={!problem.userSolution || stateStore.isChecking}
      >
        {#if stateStore.isChecking}
          <LoaderCircle class="mr-2 size-4 animate-spin" />
        {/if}
        {problem.solution ? "Check or get a hint" : "Thinking..."}
      </Button>

      {#if problem.hintSteps}
        {#each problem.hintSteps as hint, index (hint)}
          <div class="p-4 border rounded-md bg-secondary/50">
            <h3 class="font-medium mb-2">Hint Step {index + 1}</h3>
            <p>{hint}</p>
          </div>
        {/each}
      {/if}

      <div class="pt-8 border-t text-xs text-muted-foreground space-y-1">
        <p>userSolution: {JSON.stringify(problem.userSolution)}</p>
        <p>hintSteps: {JSON.stringify(problem.hintSteps)}</p>
        <p>solution: {JSON.stringify(problem.solution)}</p>
        <p>feedback: {JSON.stringify(problem.feedback)}</p>
      </div>
    </div>
  </ScrollArea>
{/if}
