<script lang="ts">
  import { marked } from "marked";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Textarea } from "$lib/components/ui/textarea/index.js";
  import { ScrollArea } from "$lib/components/ui/scroll-area/index.js";
  import * as Accordion from "$lib/components/ui/accordion/index.js";
  import { dbService, type Problem } from "$lib/db";
  import { api } from "@/api";
  import { cn } from "@/utils";

  const { problem }: { problem: Problem } = $props();
  const hints = $derived(JSON.parse(problem.hintSteps || "[]") as string[]);

  let isChecking = $state(false);
  let userSolution = $derived(problem.userSolution);
  let feedback = $state<{
    isCorrect: boolean;
    verdict: string;
    details: string;
  } | null>(null);

  export async function checkAnswer() {
    if (userSolution === null || problem.agentSolution === null || isChecking) {
      return;
    }

    isChecking = true;

    try {
      feedback = await api.checkAnswer({
        agentSolution: problem.agentSolution,
        statement: problem.statement,
        userSolution: userSolution,
      });
    } finally {
      isChecking = false;
    }
  }

  async function handleInput(val: string) {
    userSolution = val;
    await dbService.updateProblemUserSolution(problem.id, val);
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
      {isChecking ? "Checking..." : "Get Feedback"}
    </Button>

    {#if feedback}
      <div
        class={cn(
          "p-4 rounded-md ",
          feedback.isCorrect
            ? "bg-muted"
            : "bg-destructive/10 text-destructive",
        )}
      >
        <h3 class="font-semibold mb-2">
          {feedback.isCorrect ? "Correct!" : "Incorrect"}
        </h3>
        <p class="mb-2">{feedback.verdict}</p>
        {#if feedback.details}
          <pre class="whitespace-pre-wrap text-sm">{feedback.details}</pre>
        {/if}
      </div>
    {/if}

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
