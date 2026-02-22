<script lang="ts">
  import type { Snippet } from "svelte";
  import { Tooltip as TooltipPrimitive } from "bits-ui";

  let {
    open = $bindable(false),
    children,
    ...restProps
  }: TooltipPrimitive.RootProps = $props();
</script>

<TooltipPrimitive.Root bind:open {...restProps}>
  {@render (children as Snippet)?.()}
</TooltipPrimitive.Root>
