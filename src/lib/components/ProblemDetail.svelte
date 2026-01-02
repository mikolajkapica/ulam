<script lang="ts">
  import { marked } from "marked";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Textarea } from "$lib/components/ui/textarea/index.js";
  import { ScrollArea } from "$lib/components/ui/scroll-area/index.js";
  import { localDb, type Problem } from "@/local-db";
  import { api } from "@/api";

  const {
    problem,
  }: {
    problem: Problem;
  } = $props();

  const hints = $derived(JSON.parse(problem.hintSteps || "[]") as string[]);

  let isChecking = $state(false);

  export async function checkAnswer() {
    if (
      problem.userSolution === null ||
      problem.agentSolution === null ||
      !isChecking
    ) {
      return;
    }

    isChecking = true;

    try {
      const feedback = await api.checkAnswer({
        agentSolution: problem.agentSolution,
        statement: problem.statement,
        userSolution: problem.userSolution,
      });

      return feedback;
    } finally {
      isChecking = false;
    }
  }

  async function handleInput(val: string) {
    await localDb.updateProblemUserSolution(problem.id, val);
  }
</script>

<ScrollArea class="h-full">
  <div class="p-4 space-y-4">
    {@html marked(problem.statement)}

    <Textarea
      value={problem.userSolution}
      oninput={(e) => handleInput(e.currentTarget.value)}
      placeholder="Your solution..."
      class="min-h-37.5 font-mono"
    />

    <div>
      {#each hints as step, index (step)}
        <div class="mb-4 p-4 border rounded">
          <h3 class="font-semibold mb-2">Hint Step {index + 1}</h3>
          <p>{step}</p>
        </div>
      {/each}
    </div>

    <Button
      onclick={checkAnswer}
      disabled={!problem.userSolution || isChecking}
    >
      Check
    </Button>

    <div class="pt-8 border-t text-xs text-muted-foreground space-y-1">
      <p>hintSteps: {problem.hintSteps}</p>
      <p>solution: {problem.userSolution}</p>
      <p>agentSolution: {problem.agentSolution}</p>
      <p>state: {problem.state}</p>
    </div>
  </div>
</ScrollArea>
