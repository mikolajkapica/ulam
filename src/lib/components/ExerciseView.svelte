<script lang="ts">
  import {
    Send,
    Sparkles,
    Lightbulb,
    KeyRound,
    Bot,
    User,
  } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import { appState, type Node } from "$lib/state.svelte";
  import { marked } from "marked";
  import markedKatex from "marked-katex-extension";
  import DOMPurify from "isomorphic-dompurify";
  import "katex/dist/katex.min.css";

  // Configure marked for KaTeX
  marked.use(
    markedKatex({
      throwOnError: false,
    }),
  );

  let { node }: { node: Node } = $props();

  let input = $state("");
  let inputElement = $state<HTMLTextAreaElement>();
  let chatContainer = $state<HTMLElement>();
  let scrollY = $state(0);
  let isDraggingOverInput = $state(false);

  // Mentions logic
  let showMentions = $state(false);
  let mentionSearch = $state("");
  let selectedMentionIndex = $state(0);
  let mentionStartIndex = $state(-1);

  let suggestions = $derived(
    showMentions
      ? appState.nodes
          .filter((n) =>
            n.name.toLowerCase().includes(mentionSearch.slice(1).toLowerCase()),
          )
          .slice(0, 8)
      : [],
  );

  $effect(() => {
    if (suggestions.length === 0) showMentions = false;
  });

  // Implement robust hysteresis to prevent flickering on scroll boundaries
  // Threshold to minimize is 100px, threshold to expand back is 20px
  let isMinimized = $state(false);
  $effect(() => {
    if (scrollY > 100) isMinimized = true;
    else if (scrollY < 20) isMinimized = false;
  });

  // Get reactive chat session from appState
  let session = $derived(appState.getChatSession(node.id));

  // Pre-render markdown content for performance and stability
  const renderedContent = $derived(
    DOMPurify.sanitize(marked.parse(node.content || "") as string),
  );

  async function handleSubmit() {
    if (!input.trim() || session.isLoading) return;
    if (!appState.llmKey) {
      alert("Please set your API Key in Settings first.");
      return;
    }

    const userMsg = input;
    input = "";
    await appState.sendChatMessage(node.id, userMsg);
  }

  function handleSuggestion(prompt: string) {
    input = prompt;
    handleSubmit();
  }

  function handleScroll(e: Event) {
    const target = e.currentTarget as HTMLElement;
    scrollY = target.scrollTop;
  }

  $effect(() => {
    // Scroll to bottom when messages change or loading state changes
    if (session.messages.length && chatContainer) {
      chatContainer.scrollTop = chatContainer.scrollHeight;
    }
  });
</script>

<div class="relative h-full w-full overflow-hidden">
  <!-- SCROLLABLE CONTENT AREA -->
  <div
    class="h-full overflow-y-auto scroll-smooth [overflow-anchor:none]"
    bind:this={chatContainer}
    onscroll={handleScroll}
  >
    <div class="mx-auto max-w-4xl">
      <!-- Sticky Exercise Content Header -->
      <div
        class="bg-background/95 sticky top-0 z-20 flex w-full flex-col justify-center border-b border-border/50 transition-[padding,background-color] duration-300 ease-in-out {isMinimized
          ? 'py-2'
          : 'py-6'} {scrollY > 0 ? 'backdrop-blur-md' : ''}"
        style="will-change: padding;"
      >
        <div class="px-4 lg:px-6">
          <div
            class="prose prose-slate dark:prose-invert max-w-none transition-all duration-300 ease-in-out [&>p]:m-0"
          >
            <div
              class="overflow-hidden text-lg font-medium leading-relaxed text-foreground transition-[max-height] duration-300 ease-in-out"
              style="max-height: {isMinimized
                ? '3.5rem'
                : '800px'}; will-change: max-height;"
            >
              <div
                class="transition-opacity duration-300 {isMinimized
                  ? 'opacity-90'
                  : 'opacity-100'}"
              >
                <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                {@html renderedContent}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Chat Messages List -->
      <div class="space-y-4 px-4 py-6 lg:px-6">
        {#each session.messages as msg, i (i)}
          <div
            class="flex gap-4 {msg.role === 'user' ? 'flex-row-reverse' : ''}"
          >
            <div
              class="flex size-8 shrink-0 items-center justify-center rounded-full border {msg.role ===
              'assistant'
                ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                : 'bg-muted border-transparent'}"
            >
              {#if msg.role === "assistant"}
                <Bot class="size-4" />
              {:else}
                <User class="size-4" />
              {/if}
            </div>

            <div class="flex max-w-[85%] flex-col gap-1.5">
              <div
                class="prose prose-sm dark:prose-invert rounded-2xl px-4 py-2 shadow-sm {msg.role ===
                'user'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted'}"
              >
                {#if msg.role === "assistant"}
                  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                  {@html DOMPurify.sanitize(
                    marked.parse(msg.content) as string,
                  )}
                {:else}
                  <p
                    class="whitespace-pre-wrap m-0 text-[15px] leading-relaxed"
                  >
                    {msg.content}
                  </p>
                {/if}
              </div>
            </div>
          </div>
        {/each}

        {#if session.isLoading && session.messages[session.messages.length - 1]?.content === ""}
          <div class="flex gap-4 animate-in fade-in duration-300">
            <div
              class="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-full shadow-sm"
            >
              <Bot class="size-4" />
            </div>
            <div class="flex items-center">
              <span class="text-muted-foreground animate-pulse text-sm"
                >Thinking...</span
              >
            </div>
          </div>
        {/if}
      </div>
    </div>

    <!-- Spacer at the bottom to ensure last message is visible above floating input -->
    <div class="h-40 shrink-0"></div>
  </div>

  <!-- FLOATING INPUT AREA -->
  <div class="pointer-events-none absolute bottom-0 z-10 w-full p-4 lg:p-6">
    <div
      class="bg-background/80 pointer-events-auto relative mx-auto max-w-4xl rounded-xl backdrop-blur-sm"
    >
      {#if showMentions && suggestions.length > 0}
        <div
          class="bg-popover text-popover-foreground absolute bottom-full mb-2 max-h-60 w-64 overflow-y-auto rounded-md border shadow-md animate-in slide-in-from-bottom-2"
        >
          {#each suggestions as suggestion, i (suggestion.id)}
            <button
              class="flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors {i ===
              selectedMentionIndex
                ? 'bg-accent text-accent-foreground'
                : 'hover:bg-muted'}"
              onclick={() => {
                const before = input.slice(0, mentionStartIndex);
                const after = input.slice(inputElement?.selectionStart || 0);
                input = `${before}@${suggestion.name}${after}`;
                showMentions = false;
                inputElement?.focus();
              }}
            >
              <div
                class="size-2 rounded-full {suggestion.type === 'exercise'
                  ? 'bg-orange-500'
                  : suggestion.type === 'file'
                    ? 'bg-blue-500'
                    : 'bg-green-500'}"
              ></div>
              <span class="truncate">{suggestion.name}</span>
            </button>
          {/each}
        </div>
      {/if}
      {#if session.messages.length === 0}
        <div class="scrollbar-hide mb-2 flex gap-2 overflow-x-auto px-4 pt-4">
          <Button
            variant="outline"
            size="sm"
            class="h-8 gap-2 rounded-full text-xs"
            onclick={() => handleSuggestion("Can you give me a small hint?")}
          >
            <Lightbulb class="size-3" />
            Hint
          </Button>
          <Button
            variant="outline"
            size="sm"
            class="h-8 gap-2 rounded-full text-xs"
            onclick={() => handleSuggestion("Solve this step by step.")}
          >
            <KeyRound class="size-3" />
            Solve
          </Button>
          <Button
            variant="outline"
            size="sm"
            class="h-8 gap-2 rounded-full text-xs"
            onclick={() => handleSuggestion("Explain the concepts used here.")}
          >
            <Sparkles class="size-3" />
            Explain
          </Button>
        </div>
      {/if}

      <div
        class="bg-background focus-within:ring-ring relative flex items-end gap-2 rounded-xl border p-2 shadow-lg transition-all focus-within:ring-1 {isDraggingOverInput
          ? 'ring-primary border-primary ring-2'
          : ''}"
        ondragover={(e) => {
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
          isDraggingOverInput = true;
          // Focus textarea on dragover to show cursor position
          inputElement?.focus();
        }}
        ondragenter={(e) => {
          e.preventDefault();
          isDraggingOverInput = true;
        }}
        ondragleave={() => (isDraggingOverInput = false)}
        ondrop={(e) => {
          e.preventDefault();
          isDraggingOverInput = false;
          const text = e.dataTransfer?.getData("text/plain");
          if (text) {
            const start = inputElement?.selectionStart ?? input.length;
            const end = inputElement?.selectionEnd ?? input.length;
            input = input.slice(0, start) + text + input.slice(end);
            showMentions = false;
            setTimeout(() => {
              inputElement?.focus();
              const newPos = start + text.length;
              inputElement?.setSelectionRange(newPos, newPos);
            }, 0);
          }
        }}
        role="presentation"
      >
        <textarea
          bind:this={inputElement}
          bind:value={input}
          placeholder="Ask a follow-up question..."
          class="placeholder:text-muted-foreground min-h-6 max-h-50 w-full resize-none border-0 bg-transparent p-2 text-sm shadow-none focus-visible:outline-none"
          ondragover={(e) => {
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
            isDraggingOverInput = true;
            // Ensure focus when dragging directly over textarea
            inputElement?.focus();
          }}
          ondragenter={(e) => {
            e.preventDefault();
            isDraggingOverInput = true;
          }}
          ondragleave={() => (isDraggingOverInput = false)}
          ondrop={(e) => {
            e.preventDefault();
            isDraggingOverInput = false;
            const text = e.dataTransfer?.getData("text/plain");
            if (text) {
              const start = inputElement?.selectionStart ?? input.length;
              const end = inputElement?.selectionEnd ?? input.length;
              input = input.slice(0, start) + text + input.slice(end);
              showMentions = false;
              setTimeout(() => {
                inputElement?.focus();
                const newPos = start + text.length;
                inputElement?.setSelectionRange(newPos, newPos);
              }, 0);
            }
          }}
          oninput={(e) => {
            const pos = e.currentTarget.selectionStart ?? 0;
            const textBefore = input.slice(0, pos);
            const match = textBefore.match(/@[\w\s]*$/);
            if (match) {
              showMentions = true;
              mentionSearch = match[0];
              mentionStartIndex = match.index ?? -1;
              selectedMentionIndex = 0;
            } else {
              showMentions = false;
            }
          }}
          onkeydown={(e) => {
            if (showMentions && suggestions.length > 0) {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                selectedMentionIndex =
                  (selectedMentionIndex + 1) % suggestions.length;
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                selectedMentionIndex =
                  (selectedMentionIndex - 1 + suggestions.length) %
                  suggestions.length;
              } else if (e.key === "Enter" || e.key === "Tab") {
                e.preventDefault();
                const suggestion = suggestions[selectedMentionIndex];
                const before = input.slice(0, mentionStartIndex);
                const after = input.slice(inputElement?.selectionStart || 0);
                input = `${before}@${suggestion.name}${after}`;
                showMentions = false;
              } else if (e.key === "Escape") {
                showMentions = false;
              }
              return;
            }

            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          rows={1}
        ></textarea>
        <Button
          size="icon"
          variant="ghost"
          class="mb-0.5 size-9 shrink-0"
          disabled={session.isLoading || !input.trim()}
          onclick={handleSubmit}
        >
          <Send class="size-4" />
          <span class="sr-only">Send</span>
        </Button>
      </div>

      {#if !appState.llmKey}
        <p class="text-destructive p-2 text-center text-xs">
          API Key missing. Go to settings.
        </p>
      {/if}
    </div>
  </div>
</div>
