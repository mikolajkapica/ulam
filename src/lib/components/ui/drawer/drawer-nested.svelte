<script lang="ts">
  import { Drawer as DrawerPrimitive } from "vaul-svelte";
  import type { Dialog as DialogPrimitive } from "bits-ui";

  type Props = DialogPrimitive.Props & {
    shouldScaleBackground?: boolean;
    activeSnapPoint?: string | number | null;
  };

  let {
    shouldScaleBackground = true,
    open = $bindable(false),
    activeSnapPoint = $bindable(null),
    ...restProps
  }: Props = $props();
</script>

<DrawerPrimitive.NestedRoot
  {shouldScaleBackground}
  bind:open
  bind:activeSnapPoint
  {...restProps}
/>
