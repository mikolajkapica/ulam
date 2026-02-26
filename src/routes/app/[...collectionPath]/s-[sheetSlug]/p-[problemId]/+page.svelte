<script lang="ts">
  import { page } from "$app/state";
  import ClientOnly from "$lib/components/ClientOnly.svelte";
  import HandwritingInput from "$lib/components/HandwritingInput/HandwritingInput.svelte";
  import { Button } from "$lib/components/ui/button";
  import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
  } from "$lib/components/ui/tabs";
  import TextareaWithLineNumbers from "$lib/components/TextareaWithLineNumbers.svelte";
  import AnimatedEllipsis from "$lib/components/AnimatedEllipsis.svelte";
  import { getProblemByPath } from "$lib/problems/api.remote";
  import {
    FEEDBACK_HEADING_BY_VERDICT,
    FEEDBACK_TONE_BY_VERDICT,
  } from "$lib/problems/feedback";
  import { ProblemState } from "./problem-state.svelte";

  // Route params
  const collectionPath = $derived(page.params.collectionPath ?? "");
  const sheetSlug = $derived.by(() => {
    if (!page.params.sheetSlug) throw new Error("Missing sheet slug");
    return page.params.sheetSlug;
  });
  const problemId = $derived.by(() => {
    if (!page.params.problemId) throw new Error("Missing problem id");
    return page.params.problemId;
  });

  // Data Fetching (Kept outside the class so SvelteKit can SSR the initial load)
  const problemRequest = $derived(
    getProblemByPath({ collectionPath, sheetSlug, problemId }),
  );
  const problem = $derived(await problemRequest);

  // Initialize the class, passing down the reactive getters and refresh function
  const state = new ProblemState(
    () => problem,
    () => problemRequest.refresh(),
  );
</script>

<div class="h-full overflow-y-auto px-4 md:px-6 lg:px-8 py-4">
  <div class="mx-auto max-w-3xl space-y-6">
    <section
      class="prose prose-base max-w-none dark:prose-invert [&>p]:my-5 text-foreground"
    >
      {@html state.renderedStatementHtml}
    </section>

    <section
      class="rounded-lg border border-border bg-background p-4 space-y-3"
    >
      <Tabs bind:value={state.inputMode}>
        <TabsList>
          <TabsTrigger value="text">Text</TabsTrigger>
          <TabsTrigger value="draw">Canvas</TabsTrigger>
        </TabsList>
        <p class="text-xs text-muted-foreground mt-1">
          Text = keyboard input. Canvas = freehand writing and sketches.
        </p>

        <TabsContent value="text">
          <TextareaWithLineNumbers
            bind:value={state.userSolution}
            oninput={() => (state.feedback = null)}
            placeholder="Write your solution..."
            class="min-h-72 resize-y font-mono"
            spellcheck="false"
          />
        </TabsContent>

        <TabsContent value="draw">
          <div class="h-112 overflow-hidden rounded-md border border-border">
            <ClientOnly>
              <HandwritingInput bind:strokes={state.drawingStrokes} />
            </ClientOnly>
          </div>
        </TabsContent>
      </Tabs>

      <div class="flex items-center justify-between gap-3">
        <Button
          onclick={() => state.handleCheckAnswer()}
          disabled={!state.canCheckAnswer}
        >
          {state.isChecking ? "Checking..." : "Get feedback"}
        </Button>
        {#if !state.hasAgentSolution}
          <p class="text-xs text-muted-foreground">
            Feedback will be available once the model solution is ready.
          </p>
        {/if}
      </div>
    </section>

    {#if state.isProblemPending}
      <p class="text-sm text-muted-foreground">
        Waiting in solving queue<AnimatedEllipsis />
      </p>
    {:else if state.isProblemGenerating}
      <p class="text-sm text-muted-foreground">
        Generating solution and hints<AnimatedEllipsis />
      </p>
    {:else if state.isProblemFailed}
      <div class="flex items-center gap-3">
        <p class="text-sm text-destructive">
          {state.problem.errorMessage || "Problem solving failed."}
        </p>
        <Button
          variant="outline"
          size="sm"
          onclick={() => state.handleRetry(() => problemRequest.refresh())}
          disabled={state.isRetrying}
        >
          {state.isRetrying ? "Retrying..." : "Retry"}
        </Button>
      </div>
    {/if}

    {#if state.feedback}
      <section
        class={`rounded-md p-4 ${FEEDBACK_TONE_BY_VERDICT[state.feedback.verdict]}`}
      >
        <h3 class="font-semibold mb-2">
          {FEEDBACK_HEADING_BY_VERDICT[state.feedback.verdict]}
        </h3>
        <div class="prose prose-sm max-w-none dark:prose-invert">
          {@html state.renderedFeedbackDetails}
        </div>
      </section>
    {/if}

    {#if state.shouldShowHintsSection}
      <section class="space-y-3 pb-4">
        {#each state.renderedHintSteps as step, index (step.key)}
          <details
            class="rounded-lg border border-border bg-background px-4 py-3"
          >
            <summary class="cursor-pointer text-sm font-medium">
              Hint step {index + 1}
            </summary>
            <div class="prose prose-sm max-w-none dark:prose-invert mt-3">
              {@html step.html}
            </div>
          </details>
        {/each}

        {#if state.hasAgentSolution}
          <details
            class="rounded-lg border border-border bg-background px-4 py-3"
          >
            <summary class="cursor-pointer text-sm font-medium"
              >Solution</summary
            >
            <div
              class="prose prose-sm max-w-none dark:prose-invert mt-3 leading-8"
            >
              {@html state.renderedSolutionHtml}
            </div>
          </details>
        {/if}
      </section>
    {/if}
  </div>
</div>
