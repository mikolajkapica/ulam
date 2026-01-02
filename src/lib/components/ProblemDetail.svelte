<script lang="ts">
  import { marked } from "marked";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Textarea } from "$lib/components/ui/textarea/index.js";
  import { ScrollArea } from "$lib/components/ui/scroll-area/index.js";
  import * as Accordion from "$lib/components/ui/accordion/index.js";
  import { localDb, type Problem } from "@/local-db";
  import { api } from "@/api";

  const { problem }: { problem: Problem } = $props();
  const hints = $derived(JSON.parse(problem.hintSteps || "[]") as string[]);

  let isChecking = $state(false);
  let userSolution = $derived(problem.userSolution);

  export async function checkAnswer() {
    if (userSolution === null || problem.agentSolution === null || isChecking) {
      return;
    }

    isChecking = true;

    try {
      const feedback = await api.checkAnswer({
        agentSolution: problem.agentSolution,
        statement: problem.statement,
        userSolution: userSolution,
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
      value={userSolution}
      oninput={(e) => handleInput(e.currentTarget.value)}
      placeholder="Your solution..."
      class="min-h-37.5 font-mono"
    />

    <Button onclick={checkAnswer} disabled={!userSolution || isChecking}>
      Get Feedback
    </Button>

    <Accordion.Root type="multiple" class="w-full">
      {#each hints as step, index (step)}
        <Accordion.Item value="step-{index}">
          <Accordion.Trigger>Hint Step {index + 1}</Accordion.Trigger>
          <Accordion.Content>
            {step}
          </Accordion.Content>
        </Accordion.Item>
      {/each}
      <Accordion.Item value="solution">
        <Accordion.Trigger>Solution</Accordion.Trigger>
        <Accordion.Content>
          {problem.agentSolution}
        </Accordion.Content>
      </Accordion.Item>
    </Accordion.Root>
  </div>
</ScrollArea>
