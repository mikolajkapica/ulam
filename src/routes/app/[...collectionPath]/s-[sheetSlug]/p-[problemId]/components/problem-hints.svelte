<script lang="ts">
  import { renderMarkdown } from "$lib/utils";

  let {
    hintSteps,
    agentSolution,
  }: {
    hintSteps: string[] | null;
    agentSolution: string | null;
  } = $props();

  const renderedHintSteps = $derived(
    (hintSteps ?? []).map((step) => ({
      key: step,
      html: renderMarkdown(step),
    })),
  );
  const renderedSolutionHtml = $derived(renderMarkdown(agentSolution ?? ""));
  const hasAgentSolution = $derived(Boolean(agentSolution));
  const shouldShowHintsSection = $derived(
    renderedHintSteps.length > 0 || hasAgentSolution,
  );
</script>

{#if shouldShowHintsSection}
  <section class="space-y-3 pb-4">
    {#each renderedHintSteps as step, index (step.key)}
      <details class="rounded-lg border border-border bg-background px-4 py-3">
        <summary class="cursor-pointer text-sm font-medium">
          Hint step {index + 1}
        </summary>
        <div class="prose prose-sm max-w-none dark:prose-invert mt-3">
          {@html step.html}
        </div>
      </details>
    {/each}

    {#if hasAgentSolution}
      <details class="rounded-lg border border-border bg-background px-4 py-3">
        <summary class="cursor-pointer text-sm font-medium">Solution</summary>
        <div class="prose prose-sm max-w-none dark:prose-invert mt-3 leading-8">
          {@html renderedSolutionHtml}
        </div>
      </details>
    {/if}
  </section>
{/if}
