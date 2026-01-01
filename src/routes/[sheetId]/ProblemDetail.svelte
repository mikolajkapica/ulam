<script lang="ts">
  import { marked } from "marked";
  import { LoaderCircle } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Textarea } from "$lib/components/ui/textarea/index.js";
  import { ScrollArea } from "$lib/components/ui/scroll-area/index.js";
  import { store } from "./store";
  import { api } from "@/api";

  const problem = $derived(store.selectedProblem);

  let isChecking = $state(false);

  export async function checkAnswer(userSolution: string) {
    if (!problem?.userSolution || problem.agentSolution === null) {
      return;
    }

    isChecking = true;

    const feedback = await api.checkAnswer(
      problem.statement,
      problem.agentSolution,
      userSolution,
    );

    isChecking = false;

    return feedback;
  }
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
          if (problem.userSolution && !isChecking) {
            checkAnswer(problem.userSolution);
          }
        }}
        disabled={!problem.userSolution || isChecking}
      >
        {#if isChecking}
          <LoaderCircle class="mr-2 size-4 animate-spin" />
        {/if}
        Check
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
        <p>hintSteps: {JSON.stringify(problem.hintSteps)}</p>
        <p>solution: {JSON.stringify(problem.userSolution)}</p>
        <p>feedback: {JSON.stringify(problem.agentSolution)}</p>
      </div>
    </div>
  </ScrollArea>
{/if}
