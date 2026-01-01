<script lang="ts">
  import { marked } from "marked";
  import { LoaderCircle } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Textarea } from "$lib/components/ui/textarea/index.js";
  import { ScrollArea } from "$lib/components/ui/scroll-area/index.js";
  import { problemStore } from "$lib/problems.svelte";

  let problem = $state(problemStore.selectedProblem);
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
          if (problem.userSolution !== undefined && !problemStore.isChecking) {
            problemStore.checkAnswer(problem.userSolution);
          }
        }}
        disabled={problem.userSolution === undefined}
      >
        {#if problemStore.isChecking}
          <LoaderCircle class="mr-2 size-4 animate-spin" />
        {/if}
        {problem.solution ? "Check or get a hint" : "Thinking..."}
      </Button>
      <Button
        onclick={() => {
          if (problem.userSolution !== undefined && !problemStore.isChecking) {
            problemStore.checkAnswer(problem.userSolution);
          }
        }}
        disabled={problem.userSolution === undefined}
      >
        {#if problemStore.isChecking}
          <LoaderCircle class="mr-2 size-4 animate-spin" />
        {/if}
        {problem.solution ? "Check or get a hint" : "Thinking..."}
      </Button>

      <p>{JSON.stringify(problem.userSolution)}</p>
      <p>{JSON.stringify(problem.hintSteps)}</p>
      <p>{JSON.stringify(problem.solution)}</p>
      <p>{JSON.stringify(problem.feedback)}</p>
    </div>
  </ScrollArea>
{/if}
