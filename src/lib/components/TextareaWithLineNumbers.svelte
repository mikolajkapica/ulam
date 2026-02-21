<script lang="ts">
  import { Textarea } from "$lib/components/ui/textarea";
  import { cn } from "$lib/utils";

  let { value = $bindable(""), class: className, ...restProps } = $props();

  let lineNumbersRef: HTMLDivElement | null = $state(null);

  let lines = $derived(value.split("\n").length);
  let lineNumbers = $derived(
    Array.from({ length: Math.max(1, lines) }, (_, i) => i + 1),
  );

  function handleScroll(e: Event & { currentTarget: HTMLTextAreaElement }) {
    if (lineNumbersRef) {
      lineNumbersRef.scrollTop = e.currentTarget.scrollTop;
    }
  }
</script>

<div
  class={cn(
    "flex w-full relative border-input border rounded-md overflow-hidden bg-background",
    className,
  )}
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
  <Textarea
    bind:value
    onscroll={handleScroll}
    class="flex-1 bg-transparent! rounded-none border-0 focus-visible:ring-0 resize-none min-h-full whitespace-pre overflow-x-auto font-mono leading-6 py-2 shadow-none"
    spellcheck="false"
    {...restProps}
  />
</div>
