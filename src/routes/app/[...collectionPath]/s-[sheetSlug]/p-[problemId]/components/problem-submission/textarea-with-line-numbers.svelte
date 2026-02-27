<script lang="ts">
  import { Textarea } from "$lib/components/ui/textarea";
  import { cn } from "$lib/utils";
  import { mode } from "mode-watcher";
  import { createHighlighter, type Highlighter } from "shiki";

  let {
    value = $bindable(""),
    language = $bindable("none"),
    class: className,
    ...restProps
  } = $props();

  let lineNumbersRef: HTMLDivElement | null = $state(null);
  let highlightRef: HTMLDivElement | null = $state(null);
  let highlighter = $state<Highlighter | null>(null);
  let highlightedHtml = $state("");
  let highlighterPromise: Promise<Highlighter> | null = null;

  let lines = $derived(value.split("\n").length);
  let lineNumbers = $derived(
    Array.from({ length: Math.max(1, lines) }, (_, i) => i + 1),
  );

  function getHighlighter() {
    if (highlighterPromise) {
      return highlighterPromise;
    }

    highlighterPromise = createHighlighter({
      themes: ["github-dark", "github-light"],
      langs: ["latex", "typst"],
    });
    return highlighterPromise;
  }

  $effect(() => {
    getHighlighter().then((h) => (highlighter = h));
  });

  $effect(() => {
    if (highlighter && language !== "none") {
      const theme = mode.current === "dark" ? "github-dark" : "github-light";
      try {
        highlightedHtml = highlighter.codeToHtml(value, {
          lang: language,
          theme,
        });
      } catch (e) {
        console.error("Highlighting error:", e);
        highlightedHtml = "";
      }
    } else {
      highlightedHtml = "";
    }
  });

  function handleScroll(e: Event & { currentTarget: HTMLTextAreaElement }) {
    if (lineNumbersRef) {
      lineNumbersRef.scrollTop = e.currentTarget.scrollTop;
    }
    if (highlightRef) {
      highlightRef.scrollTop = e.currentTarget.scrollTop;
      highlightRef.scrollLeft = e.currentTarget.scrollLeft;
    }
  }
</script>

<div
  class={cn("flex w-full relative overflow-hidden bg-background", className)}
>
  <div
    bind:this={lineNumbersRef}
    class="flex-none w-10 py-2 pr-3 text-right text-muted-foreground bg-muted/20 border-r select-none text-base md:text-sm font-mono leading-6 overflow-hidden"
    aria-hidden="true"
  >
    {#each lineNumbers as num (num)}
      <div>{num}</div>
    {/each}
  </div>

  <div class="flex-1 relative min-h-full overflow-hidden">
    {#if language !== "none" && highlightedHtml}
      <div
        bind:this={highlightRef}
        class="absolute inset-0 pointer-events-none font-mono text-base md:text-sm leading-6 py-2 px-3 whitespace-pre overflow-hidden"
        aria-hidden="true"
      >
        {@html highlightedHtml}
      </div>
    {/if}
    <Textarea
      bind:value
      onscroll={handleScroll}
      class={cn(
        "bg-transparent! rounded-none border-0 focus-visible:ring-0 resize-none h-full w-full whitespace-pre overflow-x-auto font-mono leading-6 py-2 px-3 shadow-none absolute inset-0",
        language !== "none" && "text-transparent! caret-foreground",
      )}
      spellcheck="false"
      {...restProps}
    />
  </div>
</div>

<style>
  :global(.shiki) {
    background-color: transparent !important;
    padding: 0 !important;
    margin: 0 !important;
    font-family: inherit !important;
    font-size: inherit !important;
    line-height: inherit !important;
    display: block !important;
  }
  :global(.shiki code) {
    background-color: transparent !important;
    padding: 0 !important;
    margin: 0 !important;
    font-family: inherit !important;
    font-size: inherit !important;
    line-height: inherit !important;
    display: block !important;
  }
  :global(.shiki .line) {
    min-height: 1.5rem; /* leading-6 */
  }

  /* Ensure no ligatures change character spacing between layers */
  :global(.font-mono) {
    font-variant-ligatures: none;
  }
</style>
