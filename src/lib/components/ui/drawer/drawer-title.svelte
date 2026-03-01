<script lang="ts">
  import { Drawer as DrawerPrimitive } from "vaul-svelte";
  import { cn } from "$lib/utils";
  let {
    class: className,
    children,
    ...restProps
  }: DrawerPrimitive.TitleProps = $props();
</script>

<DrawerPrimitive.Title
  data-slot="drawer-title"
  class={cn("text-foreground font-semibold", className)}
  {...restProps}
>
  {@render children?.()}
</DrawerPrimitive.Title>
