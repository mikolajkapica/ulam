<script lang="ts">
  import { onMount } from "svelte";
  import { marked } from "marked";
  import markedKatex from "marked-katex-extension";
  import katex from "katex";
  import { Button } from "$lib/components/ui/button";
  import TextareaWithLineNumbers from "$lib/components/TextareaWithLineNumbers.svelte";
  import { ScrollArea } from "$lib/components/ui/scroll-area";
  import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
  } from "$lib/components/ui/tabs";
  import * as Select from "$lib/components/ui/select";
  import * as Accordion from "$lib/components/ui/accordion";
  import { cn } from "$lib/utils";
  import { page } from "$app/state";
  import {
    checkAnswer,
    getProblemByPath,
    retryProblemSolving,
    updateProblemUserSolution,
  } from "@/problems/api.remote";
  import AnimatedEllipsis from "@/components/AnimatedEllipsis.svelte";
  import HandwritingInput from "@/components/HandwritingInput/HandwritingInput.svelte";
  import { GripHorizontal } from "@lucide/svelte";

  const collectionPath = page.params.collectionPath ?? "";
  const sheetSlug = page.params.sheetSlug;
  if (!sheetSlug) {
    throw new Error("Missing sheetSlug, or problemId in URL parameters");
  }
  const problemId = $derived.by(() => {
    const id = page.params.problemId;
    if (!id) {
      throw new Error("Missing problemId in URL parameters");
    }
    return id;
  });

  // TODO have problems in a store
  const problem = $derived(
    await getProblemByPath({ collectionPath, sheetSlug, problemId }),
  );

  let isRetrying = $state(false);
  let isChecking = $state(false);
  let userSolution = $derived(problem.userSolution || "");
  let inputTab = $state("handwriting");
  let inputLanguage = $state("text");
  let feedback = $state<{
    isCorrect: boolean;
    verdict: string;
    details: string;
  } | null>(null);
  let hasMounted = $state(false);

  // Resizable container logic
  let containerHeight = $state(500);
  let isResizing = $state(false);
  let markedInitialized = false;

  function ensureMarked() {
    if (markedInitialized) return;
    markedInitialized = true;
    marked.use(
      markedKatex({
        throwOnError: false,
        nonStandard: true,
      }),
    );
    marked.setOptions({
      breaks: true,
      gfm: true,
    });
  }

  onMount(() => {
    hasMounted = true;
  });

  function normalizeDisplayMath(markdown: string): string {
    // marked-katex-extension requires $$ delimiters to be on separate lines.
    return markdown.replace(/\$\$([\s\S]*?)\$\$/g, (_, rawContent: string) => {
      const content = rawContent
        .replace(/^\r?\n/, "")
        .replace(/\r?\n$/, "")
        .trim();
      return `$$\n${content}\n$$`;
    });
  }

  function renderDisplayMath(markdown: string): string {
    return markdown.replace(/\$\$\s*([\s\S]*?)\s*\$\$/g, (_, rawContent: string) =>
      katex.renderToString(rawContent.trim(), {
        throwOnError: false,
        displayMode: true,
      }),
    );
  }

  function renderMarkdown(markdown: string): string {
    ensureMarked();
    const withDisplayMath = renderDisplayMath(normalizeDisplayMath(markdown));
    return marked.parse(withDisplayMath) as string;
  }

  function handleResizeStart(e: PointerEvent) {
    isResizing = true;
    (e.target as Element).setPointerCapture(e.pointerId);
  }

  function handleResizeMove(e: PointerEvent) {
    if (!isResizing) return;
    containerHeight = Math.max(200, containerHeight + e.movementY);
  }

  function handleResizeEnd(e: PointerEvent) {
    if (!isResizing) return;
    isResizing = false;
    (e.target as Element).releasePointerCapture(e.pointerId);
  }

  async function handleCheckAnswer() {
    if (!problem.userSolution || !problem.agentSolution || isChecking) {
      return;
    }

    isChecking = true;

    try {
      feedback = await checkAnswer({
        statement: problem.statement,
        agentSolution: problem.agentSolution,
        userSolution: userSolution,
      });
    } finally {
      isChecking = false;
    }
  }

  async function handleRetry() {
    if (isRetrying) return;
    isRetrying = true;
    try {
      await retryProblemSolving({
        problemId: problem.id,
        statement: problem.statement,
      });
    } finally {
      isRetrying = false;
    }
  }

  async function handleInput(val: string) {
    await updateProblemUserSolution({
      id: problem.id,
      userSolution: val,
    });
  }
</script>

<ScrollArea class="h-full">
  <div class="py-2 space-y-8 w-full">
    <div class="max-w-3xl mx-auto">
      <div
        class="prose prose-base max-w-none dark:prose-invert [&>p]:my-5 text-foreground"
      >
        {@html renderMarkdown(problem.statement)}
      </div>
    </div>

    {#if hasMounted}
      <div
        class="border border-border rounded-lg overflow-hidden bg-background max-w-3xl mx-auto flex flex-col"
        style="height: {containerHeight}px"
      >
        <Tabs bind:value={inputTab} class="gap-0 flex-1 flex flex-col h-full">
          <div
            class="w-full bg-muted shrink-0 flex items-center justify-between"
          >
            <TabsList>
              <TabsTrigger value="handwriting">Draw</TabsTrigger>
              <TabsTrigger value="text">Type</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="text" class="m-0 p-0 flex-1 relative h-full">
            <TextareaWithLineNumbers
              value={userSolution}
              language={inputLanguage}
              oninput={(e: Event & { currentTarget: HTMLTextAreaElement }) =>
                handleInput(e.currentTarget.value)}
              placeholder="Your solution..."
              class="h-full rounded-none border-0 focus-visible:ring-0 resize-none"
            />
            <div class="absolute bottom-2 right-2 z-10">
              <Select.Root
                type="single"
                value={inputLanguage}
                onValueChange={(v: string | undefined) =>
                  (inputLanguage = v ?? "text")}
              >
                <Select.Trigger class="text-[12px] h-7! px-2 bg-background/80">
                  {inputLanguage === "text"
                    ? "Txt"
                    : inputLanguage === "tex"
                      ? "TeX"
                      : "Typst"}
                </Select.Trigger>
                <Select.Content side="top">
                  <Select.Item value="text" class="text-[12px] h-7!"
                    >Txt</Select.Item
                  >
                  <Select.Item value="tex" class="text-[12px] h-7!"
                    >TeX</Select.Item
                  >
                  <Select.Item value="typst" class="text-[12px] h-7!"
                    >Typst</Select.Item
                  >
                </Select.Content>
              </Select.Root>
            </div>
          </TabsContent>

          <TabsContent
            value="handwriting"
            class="m-0 p-0 border-none shadow-none flex-1 relative h-full"
          >
            <div class="h-full w-full">
              <HandwritingInput />
            </div>
          </TabsContent>
        </Tabs>

        <div
          role="button"
          tabindex="0"
          aria-label="Resize handle"
          class="h-4 w-full bg-muted border-t border-border flex items-center justify-center cursor-ns-resize hover:bg-muted/80 touch-none shrink-0"
          onpointerdown={handleResizeStart}
          onpointermove={handleResizeMove}
          onpointerup={handleResizeEnd}
          onpointercancel={handleResizeEnd}
        >
          <GripHorizontal class="w-4 h-4 text-muted-foreground" />
        </div>
      </div>
    {:else}
      <div
        class="border border-border rounded-lg overflow-hidden bg-background max-w-3xl mx-auto h-[320px]"
      >
        <div class="h-9 bg-muted/40 border-b border-border"></div>
      </div>
    {/if}

    <div class="max-w-3xl mx-auto space-y-8">
      <Button
        onclick={handleCheckAnswer}
        disabled={!userSolution || isChecking}
      >
        {isChecking ? "Checking..." : "Get Feedback"}
      </Button>

      {#if problem.state === "processing" || problem.state === "pending"}
        <p class="text-sm text-muted-foreground">
          Solving in progress<AnimatedEllipsis />
        </p>
      {:else if problem.state === "failed"}
        <div class="flex flex-col items-start">
          <p class="text-sm text-destructive">
            {problem.errorMessage}
          </p>
          <Button
            variant="outline"
            size="sm"
            onclick={handleRetry}
            disabled={isRetrying}
          >
            {isRetrying ? "Retrying..." : "Retry"}
          </Button>
        </div>
      {/if}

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

      <Accordion.Root type="multiple">
        {#each problem.hintSteps ?? [] as step, index (step)}
          <Accordion.Item value={`step-${index}`}>
            <Accordion.Trigger>Hint Step {index + 1}</Accordion.Trigger>
            <Accordion.Content
              class="prose prose-sm max-w-none dark:prose-invert "
            >
              {@html renderMarkdown(step)}
            </Accordion.Content>
          </Accordion.Item>
        {/each}
        <Accordion.Item value="solution">
          <Accordion.Trigger>Solution</Accordion.Trigger>
          <Accordion.Content
            class="prose prose-sm max-w-none dark:prose-invert leading-8"
          >
            {@html renderMarkdown(problem.agentSolution ?? "")}
          </Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>
    </div>
  </div>
</ScrollArea>
