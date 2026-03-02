<script lang="ts">
  import { ChevronDown } from "@lucide/svelte";
  import { mathjax } from "$lib/mathjax";
  import { renderMarkdown } from "$lib/utils";

  let {
    hintSteps,
    agentSolution,
  }: {
    hintSteps: string[] | null;
    agentSolution: string | null;
  } = $props();

  const renderedHintSteps = $derived(
    (hintSteps ?? []).map((step, index) => ({
      key: `${index}:${step}`,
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
  <section class="border-t border-border pb-4">
    {#each renderedHintSteps as step, index (step.key)}
      <details class="group border-b border-border">
        <summary
          class="flex cursor-pointer list-none items-center justify-between gap-3 py-4 text-base font-semibold text-foreground [&::-webkit-details-marker]:hidden [&::marker]:content-['']"
        >
          <span>Hint step {index + 1}</span>
          <ChevronDown
            class="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
          />
        </summary>
        <div
          use:mathjax={step.html}
          class="prose-markdown prose-sm max-w-none pb-4"
        ></div>
      </details>
    {/each}

    {#if hasAgentSolution}
      <details class="group border-b border-border">
        <summary
          class="flex cursor-pointer list-none items-center justify-between gap-3 py-4 text-base font-semibold text-foreground [&::-webkit-details-marker]:hidden [&::marker]:content-['']"
        >
          <span>Solution</span>
          <ChevronDown
            class="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
          />
        </summary>
        <div
          use:mathjax={renderedSolutionHtml}
          class="prose-markdown prose-sm max-w-none pb-4"
        ></div>
      </details>
    {/if}
  </section>
{/if}
