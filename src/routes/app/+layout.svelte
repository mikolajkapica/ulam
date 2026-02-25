<script lang="ts">
  import type { Snippet } from "svelte";
  let { children }: { children: Snippet } = $props();
</script>

<div class="relative min-h-screen bg-background text-foreground overflow-hidden">
  <div
    class="pointer-events-none absolute inset-0 z-0 flex justify-center opacity-30 mask-[linear-gradient(to_bottom,white,transparent)]"
  >
    <div
      class="absolute inset-0 bg-[linear-gradient(to_right,#8080801a_1px,transparent_1px),linear-gradient(to_bottom,#8080801a_1px,transparent_1px)] bg-size-[24px_24px]"
    ></div>
  </div>

  <div class="relative z-10">
    {@render children()}
  </div>
</div>
