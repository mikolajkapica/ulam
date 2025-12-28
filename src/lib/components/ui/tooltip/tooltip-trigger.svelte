<script lang="ts">
  import { Tooltip as TooltipPrimitive } from "bits-ui";

  let {
    ref = $bindable(null),
    child,
    children,
    ...restProps
  }: TooltipPrimitive.TriggerProps = $props();
</script>

<TooltipPrimitive.Trigger bind:ref data-slot="tooltip-trigger" {...restProps}>
  {#if child}
    {@render child({ props: restProps })}
  {:else}
    {@render children?.()}
  {/if}
</TooltipPrimitive.Trigger>
