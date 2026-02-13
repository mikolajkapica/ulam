<script lang="ts">
  import { Drawer as DrawerPrimitive } from "vaul-svelte";
  import { cn } from "$lib/utils";

  let { ref = $bindable(null), class: className, ...restProps } = $props();
</script>

<DrawerPrimitive.Title
  bind:el={ref}
  data-slot="drawer-title"
  class={cn("text-foreground font-semibold", className)}
  {...restProps}
/>
